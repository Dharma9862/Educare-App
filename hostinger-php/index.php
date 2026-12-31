<?php
declare(strict_types=1);

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Missing config.php on server. Copy config.example.php to config.php and add your MySQL details.']);
    exit;
}
$config = require $configPath;

// CORS & Security Headers
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin && in_array($origin, $config['frontend_origins'] ?? [], true)) {
    header("Access-Control-Allow-Origin: {$origin}");
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// PDO MySQL Connection
try {
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $config['db_host'], $config['db_name']);
    $pdo = new PDO($dsn, $config['db_user'], $config['db_pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed. Check config.php credentials.']);
    exit;
}

function jsonOut(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function jsonBody(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function getBearerToken(): ?string {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/Bearer\s+([A-Za-z0-9._-]+)/i', $header, $m)) {
        return $m[1];
    }
    return isset($_GET['token']) && is_string($_GET['token']) ? trim($_GET['token']) : null;
}

function getCurrentUser(PDO $pdo): ?array {
    $token = getBearerToken();
    if (!$token) return null;
    $stmt = $pdo->prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? LIMIT 1');
    $stmt->execute([$token]);
    $user = $stmt->fetch();
    return $user ?: null;
}

function requireAuth(PDO $pdo): array {
    $user = getCurrentUser($pdo);
    if (!$user) jsonOut(['error' => 'Authentication required'], 401);
    return $user;
}

function requireRole(PDO $pdo, array $roles): array {
    $user = requireAuth($pdo);
    if (!in_array($user['role'], $roles, true)) {
        jsonOut(['error' => 'Permission denied'], 403);
    }
    return $user;
}

function getSetting(PDO $pdo, string $key, string $default = ''): string {
    $stmt = $pdo->prepare('SELECT setting_value FROM settings WHERE setting_key = ? LIMIT 1');
    $stmt->execute([$key]);
    $val = $stmt->fetchColumn();
    return $val !== false ? (string)$val : $default;
}

function setSetting(PDO $pdo, string $key, string $value): void {
    $stmt = $pdo->prepare('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)');
    $stmt->execute([$key, $value]);
}

function ensureUserProfileColumns(PDO $pdo): void {
    static $checked = false;
    if ($checked) return;
    $checked = true;
    $cols = [
        'roll_no' => 'VARCHAR(60) NULL',
        'target_exam' => 'VARCHAR(120) NULL',
        'dob' => 'VARCHAR(20) NULL',
    ];
    foreach ($cols as $col => $def) {
        try {
            $res = $pdo->query("SHOW COLUMNS FROM users LIKE '{$col}'")->fetch();
            if (!$res) {
                $pdo->exec("ALTER TABLE users ADD COLUMN {$col} {$def}");
            }
        } catch (Throwable $e) {
            // ignore if already exists or restricted
        }
    }
}

function publicUser(array $u): array {
    return [
        'id' => $u['id'],
        'name' => $u['name'],
        'email' => $u['email'],
        'role' => $u['role'],
        'rollNo' => (string)($u['roll_no'] ?? ''),
        'targetExam' => (string)($u['target_exam'] ?? ''),
        'dob' => (string)($u['dob'] ?? ''),
        'planId' => $u['plan_id'] ?? 'starter',
        'storageLimitBytes' => (int)($u['storage_limit_bytes'] ?? 1073741824),
        'walletCredits' => (int)($u['wallet_credits'] ?? 0),
    ];
}

function generateEnrollmentId(): string {
    return 'EDU-CRS-' . strtoupper(bin2hex(random_bytes(4)));
}

function enrollStudent(PDO $pdo, string $userId, array $course): string {
    $stmt = $pdo->prepare('SELECT enrollment_id FROM enrollments WHERE course_id = ? AND user_id = ? LIMIT 1');
    $stmt->execute([$course['id'], $userId]);
    $existing = $stmt->fetchColumn();
    if ($existing) return (string)$existing;

    $enrollmentId = generateEnrollmentId();
    $ins = $pdo->prepare('INSERT INTO enrollments (enrollment_id, course_id, user_id) VALUES (?, ?, ?)');
    $ins->execute([$enrollmentId, $course['id'], $userId]);

    if (!empty($course['classroom_id'])) {
        $mem = $pdo->prepare('INSERT IGNORE INTO classroom_members (classroom_id, user_id) VALUES (?, ?)');
        $mem->execute([$course['classroom_id'], $userId]);
    }
    return $enrollmentId;
}

function sendNotif(PDO $pdo, string $title, string $message, string $senderName, string $senderRole, string $scope = 'all', ?string $targetUserId = null, ?string $classroomId = null): void {
    $id = 'ntf-' . time() . '-' . bin2hex(random_bytes(3));
    $stmt = $pdo->prepare('INSERT INTO notifications (id, title, message, sender_name, sender_role, scope, target_user_id, classroom_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    $stmt->execute([$id, $title, $message, $senderName, $senderRole, $scope, $targetUserId, $classroomId]);
}

// Parse path cleanly (case-insensitive; works at root, /educare, /Educare, or /api)
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = preg_replace('#^/(?:educare|api)(?:/(?:educare|api))?#i', '', rtrim($uriPath, '/'));
$path = preg_replace('#^/index\.php#i', '', $path ?? '');
if ($path === '') $path = '/';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// --- PUBLIC ROUTES ---
if ($method === 'GET' && ($path === '/health' || $path === '/')) {
    jsonOut(['status' => 'ok', 'runtime' => 'php-mysql']);
}

if ($method === 'GET' && $path === '/app-links') {
    jsonOut([
        'playStoreUrl' => getSetting($pdo, 'play_store_url', ''),
        'apkDownloadUrl' => getSetting($pdo, 'apk_download_url', ''),
    ]);
}

if ($method === 'GET' && $path === '/auth/google/config') {
    $enabled = !empty($config['google_client_id']) && !empty($config['google_client_secret']);
    jsonOut(['enabled' => $enabled]);
}

if ($method === 'GET' && $path === '/auth/google') {
    if (empty($config['google_client_id']) || empty($config['google_client_secret'])) {
        $fe = rtrim($config['frontend_url'] ?? 'https://oservices.in/educare', '/');
        header('Location: ' . $fe . '/#auth_error=' . urlencode('Google Sign-In is not configured yet.'));
        exit;
    }
    $state = bin2hex(random_bytes(16));
    setcookie('educare_oauth_state', $state, [
        'expires' => time() + 600,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    $redirectUri = $config['google_redirect_uri'] ?? 'https://api.oservices.in/Educare/auth/google/callback';
    $params = http_build_query([
        'client_id' => $config['google_client_id'],
        'redirect_uri' => $redirectUri,
        'response_type' => 'code',
        'scope' => 'openid email profile',
        'state' => $state,
        'access_type' => 'online',
        'prompt' => 'select_account',
    ]);
    header('Location: https://accounts.google.com/o/oauth2/v2/auth?' . $params);
    exit;
}

if ($method === 'GET' && $path === '/auth/google/callback') {
    $fe = rtrim($config['frontend_url'] ?? 'https://oservices.in/educare', '/');
    $code = (string)($_GET['code'] ?? '');
    $incomingState = (string)($_GET['state'] ?? '');
    $expectedState = (string)($_COOKIE['educare_oauth_state'] ?? '');
    setcookie('educare_oauth_state', '', ['expires' => time() - 3600, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
    if ($expectedState === '' || !hash_equals($expectedState, $incomingState)) {
        header('Location: ' . $fe . '/#auth_error=' . urlencode('Invalid OAuth state. Please try signing in again.'));
        exit;
    }
    if ($code === '' || empty($config['google_client_id']) || empty($config['google_client_secret'])) {
        header('Location: ' . $fe . '/#auth_error=' . urlencode('Google Sign-In failed or was cancelled.'));
        exit;
    }
    $redirectUri = $config['google_redirect_uri'] ?? 'https://api.oservices.in/Educare/auth/google/callback';
    $ch = curl_init('https://oauth2.googleapis.com/token');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POSTFIELDS => http_build_query([
            'code' => $code,
            'client_id' => $config['google_client_id'],
            'client_secret' => $config['google_client_secret'],
            'redirect_uri' => $redirectUri,
            'grant_type' => 'authorization_code',
        ]),
    ]);
    $tokenResp = json_decode((string)curl_exec($ch), true);
    curl_close($ch);
    $accessToken = (string)($tokenResp['access_token'] ?? '');
    if ($accessToken === '') {
        header('Location: ' . $fe . '/#auth_error=' . urlencode('Could not verify Google account.'));
        exit;
    }
    $ch2 = curl_init('https://www.googleapis.com/oauth2/v2/userinfo');
    curl_setopt_array($ch2, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $accessToken],
    ]);
    $profile = json_decode((string)curl_exec($ch2), true);
    curl_close($ch2);
    $email = strtolower(trim((string)($profile['email'] ?? '')));
    $name = trim((string)($profile['name'] ?? 'Google User'));
    if ($email === '') {
        header('Location: ' . $fe . '/#auth_error=' . urlencode('Google account email unavailable.'));
        exit;
    }
    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user) {
        $id = 'usr-' . time() . '-' . bin2hex(random_bytes(3));
        $randHash = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
        $pdo->prepare('INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)')->execute([$id, $name, $email, $randHash, 'Student']);
        $user = ['id' => $id];
    }
    $token = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)')->execute([$token, $user['id']]);
    header('Location: ' . $fe . '/#google_token=' . urlencode($token));
    exit;
}

// --- AUTH ---
if ($method === 'POST' && $path === '/auth/signup') {
    ensureUserProfileColumns($pdo);
    $b = jsonBody();
    $name = trim((string)($b['name'] ?? ''));
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $password = (string)($b['password'] ?? '');
    $role = in_array(($b['role'] ?? 'Student'), ['Teacher', 'Student'], true) ? $b['role'] : 'Student';
    $rollNo = $role === 'Student' ? trim((string)($b['rollNo'] ?? '')) : '';
    $targetExam = $role === 'Student' ? trim((string)($b['targetExam'] ?? '')) : '';
    $dob = $role === 'Student' ? trim((string)($b['dob'] ?? '')) : '';

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
        jsonOut(['error' => 'Valid name, email, and password (min 6 chars) are required.'], 400);
    }
    if ($dob !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dob)) {
        jsonOut(['error' => 'Invalid Date of Birth format. Use YYYY-MM-DD.'], 400);
    }
    $check = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $check->execute([$email]);
    if ($check->fetch()) jsonOut(['error' => 'Email is already registered.'], 409);

    $id = 'usr-' . time() . '-' . bin2hex(random_bytes(3));
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $ins = $pdo->prepare('INSERT INTO users (id, name, email, password_hash, role, roll_no, target_exam, dob) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    $ins->execute([$id, $name, $email, $hash, $role, $rollNo ?: null, $targetExam ?: null, $dob ?: null]);

    $token = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)')->execute([$token, $id]);
    $uStmt = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $uStmt->execute([$id]);
    $u = $uStmt->fetch();
    jsonOut(['success' => true, 'token' => $token, 'user' => publicUser($u)], 201);
}

if ($method === 'POST' && $path === '/auth/login') {
    $b = jsonBody();
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $password = (string)($b['password'] ?? '');
    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user || !password_verify($password, $user['password_hash'])) {
        jsonOut(['error' => 'Invalid email or password.'], 401);
    }
    $token = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)')->execute([$token, $user['id']]);
    jsonOut(['success' => true, 'token' => $token, 'user' => publicUser($user)]);
}

if ($method === 'GET' && $path === '/auth/me') {
    $user = requireAuth($pdo);
    jsonOut(['user' => publicUser($user)]);
}

if ($method === 'POST' && $path === '/auth/logout') {
    $token = getBearerToken();
    if ($token) {
        $pdo->prepare('DELETE FROM sessions WHERE token = ?')->execute([$token]);
    }
    jsonOut(['success' => true]);
}

if ($method === 'DELETE' && $path === '/auth/account') {
    $user = requireAuth($pdo);
    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$user['id']]);
        $pdo->prepare('DELETE FROM enrollments WHERE user_id = ?')->execute([$user['id']]);
        $pdo->prepare('DELETE FROM classroom_members WHERE user_id = ?')->execute([$user['id']]);
        $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$user['id']]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        jsonOut(['error' => 'Could not delete account from database.'], 500);
    }
    jsonOut(['success' => true]);
}

// --- PROFILE ---
if ($method === 'GET' && $path === '/profile') {
    ensureUserProfileColumns($pdo);
    $user = requireAuth($pdo);
    jsonOut([
        'profile' => [
            'name' => $user['name'],
            'rollNo' => (string)($user['roll_no'] ?? ''),
            'role' => $user['role'],
            'targetExam' => (string)($user['target_exam'] ?? ''),
            'email' => $user['email'],
            'dob' => (string)($user['dob'] ?? ''),
        ],
    ]);
}

if ($method === 'POST' && $path === '/profile') {
    ensureUserProfileColumns($pdo);
    $user = requireAuth($pdo);
    $b = jsonBody();
    $name = trim((string)($b['name'] ?? ''));
    if ($name === '') jsonOut(['error' => 'Name is required.'], 400);
    $rollNo = trim((string)($b['rollNo'] ?? ''));
    $targetExam = trim((string)($b['targetExam'] ?? ''));
    $email = strtolower(trim((string)($b['email'] ?? $user['email'])));
    $dob = trim((string)($b['dob'] ?? ''));
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonOut(['error' => 'Valid email address is required.'], 400);
    }
    if ($dob !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dob)) {
        jsonOut(['error' => 'Invalid Date of Birth format. Use YYYY-MM-DD.'], 400);
    }
    if ($email !== strtolower((string)$user['email'])) {
        $chk = $pdo->prepare('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1');
        $chk->execute([$email, $user['id']]);
        if ($chk->fetch()) jsonOut(['error' => 'That email is already in use by another account.'], 409);
    }
    $upd = $pdo->prepare('UPDATE users SET name = ?, roll_no = ?, target_exam = ?, email = ?, dob = ? WHERE id = ?');
    $upd->execute([$name, $rollNo ?: null, $targetExam ?: null, $email, $dob ?: null, $user['id']]);
    jsonOut([
        'success' => true,
        'profile' => [
            'name' => $name,
            'rollNo' => $rollNo,
            'role' => $user['role'],
            'targetExam' => $targetExam,
            'email' => $email,
            'dob' => $dob,
        ],
    ]);
}

// --- COURSES ---
if ($method === 'GET' && $path === '/courses') {
    $user = requireAuth($pdo);
    if ($user['role'] === 'Teacher') {
        $stmt = $pdo->prepare('SELECT * FROM courses WHERE teacher_id = ? ORDER BY created_at DESC');
        $stmt->execute([$user['id']]);
        $rows = $stmt->fetchAll();
        $earned = array_sum(array_column($rows, 'total_earned'));
        $sales = array_sum(array_column($rows, 'sales_count'));
        jsonOut(['courses' => array_map(fn($c) => [
            'id' => $c['id'], 'teacherId' => $c['teacher_id'], 'teacherName' => $c['teacher_name'],
            'classroomId' => $c['classroom_id'], 'title' => $c['title'], 'subject' => $c['subject'],
            'priceINR' => (int)$c['price_inr'], 'description' => $c['description'],
            'salesCount' => (int)$c['sales_count'], 'totalEarned' => (int)$c['total_earned'],
        ], $rows), 'totalEarned' => (int)$earned, 'totalSales' => (int)$sales]);
    }
    $rows = $pdo->query('SELECT * FROM courses ORDER BY created_at DESC')->fetchAll();
    $enStmt = $pdo->prepare('SELECT course_id, enrollment_id, enrolled_at FROM enrollments WHERE user_id = ?');
    $enStmt->execute([$user['id']]);
    $enrolledMap = [];
    foreach ($enStmt->fetchAll() as $e) {
        $enrolledMap[$e['course_id']] = $e;
    }
    $out = array_map(function ($c) use ($enrolledMap) {
        $ec = $enrolledMap[$c['id']] ?? null;
        return [
            'id' => $c['id'], 'teacherId' => $c['teacher_id'], 'teacherName' => $c['teacher_name'],
            'classroomId' => $c['classroom_id'], 'title' => $c['title'], 'subject' => $c['subject'],
            'priceINR' => (int)$c['price_inr'], 'description' => $c['description'],
            'salesCount' => (int)$c['sales_count'],
            'enrolled' => $ec !== null,
            'enrollmentId' => $ec['enrollment_id'] ?? '',
            'enrolledAt' => $ec['enrolled_at'] ?? '',
        ];
    }, $rows);
    jsonOut(['courses' => $out]);
}

if ($method === 'POST' && $path === '/courses') {
    $user = requireRole($pdo, ['Teacher']);
    $b = jsonBody();
    $title = trim((string)($b['title'] ?? ''));
    if ($title === '') jsonOut(['error' => 'Course title is required.'], 400);
    $id = 'crs-' . time() . '-' . bin2hex(random_bytes(2));
    $price = max(0, (int)round((float)($b['priceINR'] ?? 0)));
    $stmt = $pdo->prepare('INSERT INTO courses (id, teacher_id, teacher_name, classroom_id, title, subject, price_inr, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    $stmt->execute([$id, $user['id'], $user['name'], $b['classroomId'] ?? '', $title, trim((string)($b['subject'] ?? 'General')), $price, trim((string)($b['description'] ?? ''))]);
    sendNotif($pdo, 'New Course Available!', "{$user['name']} published \"{$title}\".", $user['name'], 'Teacher', 'all');
    jsonOut(['success' => true, 'course' => ['id' => $id, 'title' => $title, 'priceINR' => $price]], 201);
}

if ($method === 'POST' && preg_match('#^/courses/([^/]+)/buy$#', $path, $m)) {
    $user = requireAuth($pdo);
    $courseId = $m[1];
    $stmt = $pdo->prepare('SELECT * FROM courses WHERE id = ? LIMIT 1');
    $stmt->execute([$courseId]);
    $course = $stmt->fetch();
    if (!$course) jsonOut(['error' => 'Course not found.'], 404);
    if ((int)$course['price_inr'] > 0) {
        jsonOut(['error' => 'Payment required. Complete checkout to enroll in this course.'], 402);
    }
    $enrollmentId = enrollStudent($pdo, $user['id'], $course);
    jsonOut(['success' => true, 'enrollmentId' => $enrollmentId, 'classroomId' => $course['classroom_id'] ?? '']);
}

// --- PAYMENTS CONFIG ---
if ($method === 'GET' && $path === '/payments/config') {
    requireAuth($pdo);
    $itemType = $_GET['itemType'] ?? 'plan';
    $itemId = $_GET['itemId'] ?? '';
    $rzpReady = !empty($config['razorpay_key_id']) && !empty($config['razorpay_key_secret']);
    $commPct = (int)getSetting($pdo, 'platform_commission_pct', '2');

    if ($itemType === 'plan') {
        jsonOut([
            'gateway' => 'razorpay',
            'razorpayConfigured' => $rzpReady,
            'razorpayKeyId' => $rzpReady ? $config['razorpay_key_id'] : '',
            'manualUpiEnabled' => false,
            'upiId' => '',
            'payeeName' => 'Educare',
        ]);
    }
    $teacher = null;
    if ($itemType === 'course') {
        $stmt = $pdo->prepare('SELECT u.* FROM courses c JOIN users u ON u.id = c.teacher_id WHERE c.id = ? LIMIT 1');
        $stmt->execute([$itemId]);
        $teacher = $stmt->fetch();
    } elseif ($itemType === 'fee') {
        ensureFeesTable($pdo);
        $stmt = $pdo->prepare('SELECT u.* FROM fee_installments f JOIN users u ON u.id = f.teacher_id WHERE f.id = ? LIMIT 1');
        $stmt->execute([$itemId]);
        $teacher = $stmt->fetch();
    }
    $upiId = $teacher['upi_id'] ?? '';
    $payeeName = $teacher['payee_name'] ?? ($teacher['name'] ?? 'Teacher');
    $qrUrl = !empty($teacher['qr_file']) ? "/api/teachers/{$teacher['id']}/qr" : '';
    $usePlatform = $teacher ? ((int)$teacher['use_platform_gateway'] === 1) : true;
    jsonOut([
        'gateway' => ($rzpReady && $usePlatform) ? 'platform_razorpay_for_teacher' : 'teacher_upi_qr',
        'razorpayConfigured' => $rzpReady && $usePlatform,
        'razorpayKeyId' => ($rzpReady && $usePlatform) ? $config['razorpay_key_id'] : '',
        'platformRazorpayAvailable' => $rzpReady && $usePlatform,
        'platformCommissionPct' => $commPct,
        'manualUpiEnabled' => ($upiId !== '' || $qrUrl !== ''),
        'upiId' => $upiId,
        'payeeName' => $payeeName,
        'qrUrl' => $qrUrl,
    ]);
}

// --- MANUAL UPI SUBMIT ---
if ($method === 'POST' && $path === '/payments/upi/submit') {
    $user = requireAuth($pdo);
    $b = jsonBody();
    if (($b['itemType'] ?? '') === 'plan') {
        jsonOut(['error' => 'Platform plans must be paid via Razorpay.'], 400);
    }
    $utr = strtoupper(preg_replace('/[^A-Za-z0-9-]/', '', trim((string)($b['utrRef'] ?? ''))));
    if (strlen($utr) < 6 || strlen($utr) > 30) {
        jsonOut(['error' => 'Enter a valid 6-30 character UTR / Reference number.'], 400);
    }
    $dup = $pdo->prepare('SELECT id FROM payments WHERE utr_ref = ? LIMIT 1');
    $dup->execute([$utr]);
    if ($dup->fetch()) jsonOut(['error' => 'This UTR reference number has already been submitted.'], 409);

    $itemType = ($b['itemType'] ?? 'course') === 'fee' ? 'fee' : 'course';
    $itemId = (string)($b['itemId'] ?? '');
    $teacherId = '';
    $teacherName = 'Instructor';
    $itemTitle = '';
    $amount = 0;

    if ($itemType === 'fee') {
        ensureFeesTable($pdo);
        $fStmt = $pdo->prepare('SELECT * FROM fee_installments WHERE id = ? LIMIT 1');
        $fStmt->execute([$itemId]);
        $inst = $fStmt->fetch();
        if (!$inst) jsonOut(['error' => 'Fee installment not found.'], 404);
        if (($inst['status'] ?? '') === 'paid') jsonOut(['error' => 'This fee installment is already paid.'], 409);
        $teacherId = (string)$inst['teacher_id'];
        $teacherName = (string)($inst['teacher_name'] ?? 'Instructor');
        $itemTitle = (string)$inst['title'];
        $amount = (int)$inst['amount'];
    } else {
        $cStmt = $pdo->prepare('SELECT * FROM courses WHERE id = ? LIMIT 1');
        $cStmt->execute([$itemId]);
        $course = $cStmt->fetch();
        if (!$course) jsonOut(['error' => 'Course not found.'], 404);
        $teacherId = (string)$course['teacher_id'];
        $teacherName = (string)($course['teacher_name'] ?? 'Instructor');
        $itemTitle = (string)$course['title'];
        $amount = (int)$course['price_inr'];
    }

    $score = preg_match('/^\d{12}$/', $utr) ? 95 : 70;
    $note = $score === 95 ? 'Valid unique 12-digit UTR — ready for quick check & approval.' : 'Non-standard format — double-check in your UPI app.';
    $pid = 'upi-' . time() . '-' . bin2hex(random_bytes(2));
    $ins = $pdo->prepare('INSERT INTO payments (id, user_id, user_name, user_email, teacher_id, teacher_name, method, utr_ref, item_type, item_id, item_title, final_amount, status, verification_score, verification_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    $ins->execute([$pid, $user['id'], $user['name'], $user['email'], $teacherId, $teacherName, 'teacher_upi_qr', $utr, $itemType, $itemId, $itemTitle, $amount, 'pending_approval', $score, $note]);

    if ($itemType === 'fee') {
        $pdo->prepare('UPDATE fee_installments SET status = ?, payment_method = ? WHERE id = ?')->execute(['pending_approval', 'teacher_upi_qr', $itemId]);
    }

    sendNotif($pdo, 'New Student Payment (UTR Submitted)', "{$user['name']} paid ₹{$amount} for \"{$itemTitle}\" (UTR: {$utr}). Smart Check: {$score}%.", $user['name'], 'Student', 'user', $teacherId);
    jsonOut(['success' => true, 'message' => 'Payment submitted for teacher verification!', 'paymentId' => $pid]);
}

// --- OWNER APP LINKS & PAYOUTS ---
if ($method === 'POST' && $path === '/owner/app-links') {
    requireRole($pdo, ['Owner']);
    $b = jsonBody();
    foreach (['playStoreUrl' => 'play_store_url', 'apkDownloadUrl' => 'apk_download_url'] as $field => $key) {
        $val = trim((string)($b[$field] ?? ''));
        if ($val !== '' && !preg_match('#^https?://#i', $val)) {
            jsonOut(['error' => 'App links must start with https:// or http://'], 400);
        }
        setSetting($pdo, $key, $val);
    }
    jsonOut(['success' => true]);
}

if ($method === 'GET' && $path === '/owner/payouts') {
    requireRole($pdo, ['Owner']);
    $rows = $pdo->query('SELECT * FROM teacher_payouts ORDER BY created_at DESC')->fetchAll();
    $pendingTotal = array_sum(array_map(fn($r) => $r['status'] === 'pending' ? (int)$r['net_payout_inr'] : 0, $rows));
    jsonOut([
        'payouts' => $rows,
        'pendingTotal' => $pendingTotal,
        'platformCommissionPct' => (int)getSetting($pdo, 'platform_commission_pct', '2'),
    ]);
}

if ($method === 'GET' && $path === '/payments/my') {
    $user = requireAuth($pdo);
    $stmt = $pdo->prepare('SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC');
    $stmt->execute([$user['id']]);
    jsonOut(['payments' => $stmt->fetchAll()]);
}

// --- FEES MANAGEMENT ---
function ensureFeesTable(PDO $pdo): void {
    static $ready = false;
    if ($ready) return;
    $ready = true;
    $pdo->exec("CREATE TABLE IF NOT EXISTS fee_installments (
        id VARCHAR(64) PRIMARY KEY,
        teacher_id VARCHAR(64) NOT NULL,
        teacher_name VARCHAR(120) NULL,
        student_id VARCHAR(64) NULL,
        student_name VARCHAR(120) NULL,
        registration_id VARCHAR(120) NULL,
        title VARCHAR(160) NOT NULL,
        month_label VARCHAR(60) NOT NULL DEFAULT '',
        amount INT NOT NULL DEFAULT 0,
        due_date VARCHAR(40) NOT NULL DEFAULT '',
        status VARCHAR(32) NOT NULL DEFAULT 'pending',
        paid_date VARCHAR(40) NULL,
        receipt_id VARCHAR(64) NULL,
        payment_method VARCHAR(40) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $extraCols = [
        'teacher_name' => 'VARCHAR(120) NULL',
        'student_id' => 'VARCHAR(64) NULL',
        'student_name' => 'VARCHAR(120) NULL',
        'registration_id' => 'VARCHAR(120) NULL',
        'payment_method' => 'VARCHAR(40) NULL',
    ];
    foreach ($extraCols as $col => $def) {
        try {
            if (!$pdo->query("SHOW COLUMNS FROM fee_installments LIKE '{$col}'")->fetch()) {
                $pdo->exec("ALTER TABLE fee_installments ADD COLUMN {$col} {$def}");
            }
        } catch (Throwable $e) {
            // ignore if restricted
        }
    }
    try {
        $pdo->exec("ALTER TABLE fee_installments MODIFY COLUMN status VARCHAR(32) NOT NULL DEFAULT 'pending'");
    } catch (Throwable $e) {
        // ignore
    }
}

function formatFeesPayload(PDO $pdo, array $user): array {
    ensureFeesTable($pdo);
    if ($user['role'] === 'Owner') {
        $rows = $pdo->query('SELECT * FROM fee_installments ORDER BY created_at DESC')->fetchAll();
    } elseif ($user['role'] === 'Teacher') {
        $stmt = $pdo->prepare('SELECT * FROM fee_installments WHERE teacher_id = ? ORDER BY created_at DESC');
        $stmt->execute([$user['id']]);
        $rows = $stmt->fetchAll();
    } else {
        $roll = strtolower(trim((string)($user['roll_no'] ?? '')));
        $email = strtolower(trim((string)($user['email'] ?? '')));
        $stmt = $pdo->prepare("SELECT * FROM fee_installments WHERE student_id = ? OR (? <> '' AND LOWER(registration_id) = ?) OR (? <> '' AND LOWER(registration_id) = ?) OR ((student_id IS NULL OR student_id = '') AND (registration_id IS NULL OR registration_id = '')) ORDER BY created_at DESC");
        $stmt->execute([$user['id'], $roll, $roll, $email, $email]);
        $rows = $stmt->fetchAll();
    }

    $totalFee = 0;
    $paidFee = 0;
    $installments = [];
    foreach ($rows as $r) {
        $amt = (int)$r['amount'];
        $totalFee += $amt;
        if ($r['status'] === 'paid') $paidFee += $amt;
        $receipt = $r['receipt_id'] ?: null;
        $installments[] = [
            'id' => $r['id'],
            'title' => $r['title'],
            'month' => $r['month_label'],
            'amount' => $amt,
            'dueDate' => $r['due_date'],
            'status' => $r['status'],
            'paidDate' => $r['paid_date'] ?: null,
            'receiptId' => $receipt,
            'receiptNumber' => $receipt,
            'studentId' => $r['student_id'] ?: null,
            'studentName' => $r['student_name'] ?: null,
            'registrationId' => $r['registration_id'] ?: null,
            'teacherId' => $r['teacher_id'] ?: null,
            'teacherName' => $r['teacher_name'] ?: null,
            'paymentMethod' => $r['payment_method'] ?: null,
        ];
    }
    return [
        'totalFee' => $totalFee,
        'paidFee' => $paidFee,
        'pendingFee' => max(0, $totalFee - $paidFee),
        'currency' => '₹',
        'installments' => $installments,
    ];
}

if ($method === 'GET' && $path === '/fees') {
    $user = requireAuth($pdo);
    ensureUserProfileColumns($pdo);
    jsonOut(formatFeesPayload($pdo, $user));
}

if ($method === 'POST' && $path === '/fees/installments') {
    $user = requireRole($pdo, ['Teacher', 'Owner']);
    ensureFeesTable($pdo);
    ensureUserProfileColumns($pdo);
    $b = jsonBody();
    $title = trim((string)($b['title'] ?? ''));
    $amount = max(0, (int)round((float)($b['amount'] ?? 0)));
    if ($title === '' || $amount <= 0) {
        jsonOut(['error' => 'Title and positive amount are required.'], 400);
    }
    $month = trim((string)($b['month'] ?? date('F Y')));
    $dueDate = trim((string)($b['dueDate'] ?? date('Y-m-d', strtotime('+7 days'))));

    $regIds = [];
    if (!empty($b['registrationIds']) && is_array($b['registrationIds'])) {
        foreach ($b['registrationIds'] as $rid) {
            $clean = trim((string)$rid);
            if ($clean !== '') $regIds[] = $clean;
        }
    } elseif (!empty($b['registrationId']) && is_string($b['registrationId'])) {
        $clean = trim($b['registrationId']);
        if ($clean !== '') $regIds[] = $clean;
    }
    $regIds = array_values(array_unique($regIds));

    if (empty($regIds)) {
        $regIds = [''];
    }

    $created = [];
    $lookup = $pdo->prepare('SELECT id, name, roll_no, email FROM users WHERE LOWER(roll_no) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1');
    $ins = $pdo->prepare('INSERT INTO fee_installments (id, teacher_id, teacher_name, student_id, student_name, registration_id, title, month_label, amount, due_date, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    foreach ($regIds as $idx => $rid) {
        $student = null;
        if ($rid !== '') {
            $lookup->execute([$rid, $rid]);
            $student = $lookup->fetch() ?: null;
        }
        $id = 'fee-' . time() . '-' . $idx . '-' . bin2hex(random_bytes(2));
        $ins->execute([
            $id,
            $user['id'],
            $user['name'],
            $student ? $student['id'] : null,
            $student ? $student['name'] : null,
            $rid !== '' ? $rid : null,
            $title,
            $month,
            $amount,
            $dueDate,
            'pending',
        ]);
        $created[] = ['id' => $id, 'registrationId' => $rid, 'studentName' => $student['name'] ?? null];
        if ($student) {
            sendNotif($pdo, 'New Fee Assigned', "{$user['name']} added ₹{$amount} fee for \"{$title}\" (Due: {$dueDate}). Pay online from Fee Management.", $user['name'], $user['role'], 'user', $student['id']);
        }
    }
    jsonOut(['success' => true, 'count' => count($created), 'created' => $created, 'fees' => formatFeesPayload($pdo, $user)], 201);
}

if ($method === 'POST' && $path === '/fees/pay') {
    $user = requireAuth($pdo);
    ensureFeesTable($pdo);
    ensureUserProfileColumns($pdo);
    $b = jsonBody();
    $installmentId = trim((string)($b['installmentId'] ?? ''));
    $stmt = $pdo->prepare('SELECT * FROM fee_installments WHERE id = ? LIMIT 1');
    $stmt->execute([$installmentId]);
    $inst = $stmt->fetch();
    if (!$inst) jsonOut(['error' => 'Fee installment not found.'], 404);
    if ($inst['status'] === 'paid') jsonOut(['success' => true, 'alreadyPaid' => true, 'fees' => formatFeesPayload($pdo, $user)]);

    $receiptId = 'RCP-' . strtoupper(bin2hex(random_bytes(4)));
    $paidDate = date('Y-m-d');
    $upd = $pdo->prepare('UPDATE fee_installments SET status = ?, paid_date = ?, receipt_id = ? WHERE id = ?');
    $upd->execute(['paid', $paidDate, $receiptId, $installmentId]);
    sendNotif($pdo, 'Fee Paid!', "{$user['name']} paid ₹{$inst['amount']} for \"{$inst['title']}\" (Receipt: {$receiptId}).", $user['name'], $user['role'], 'user', $inst['teacher_id']);
    jsonOut(['success' => true, 'receiptId' => $receiptId, 'paidDate' => $paidDate, 'fees' => formatFeesPayload($pdo, $user)]);
}

jsonOut(['error' => 'Endpoint not found', 'path' => $path], 404);
