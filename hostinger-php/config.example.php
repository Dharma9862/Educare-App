<?php
/**
 * Rename this file to config.php after uploading to api.oservices.in
 * Fill in your Hostinger MySQL credentials from hPanel -> Databases -> MySQL
 * NEVER commit config.php with real secrets to GitHub!
 */
return [
    'db_host' => 'localhost',
    'db_name' => 'uXXXXXXXXX_educare',
    'db_user' => 'uXXXXXXXXX_user',
    'db_pass' => 'CHANGE_ME_STRONG_DB_PASSWORD',

    'frontend_origins' => [
        'https://oservices.in',
        'https://www.oservices.in',
        'https://localhost',
        'capacitor://localhost',
        'http://localhost:3000',
    ],

    // Optional Razorpay keys (server-side only; never expose secrets)
    'razorpay_key_id' => '',
    'razorpay_key_secret' => '',
    'razorpay_webhook_secret' => '',

    // Optional Google OAuth 2.0
    'google_client_id' => '',
    'google_client_secret' => '',
];
