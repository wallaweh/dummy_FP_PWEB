<?php
$baseUrl = 'http://localhost:8000/api';
$passed = 0;
$failed = 0;

function httpRequest($method, $url, $headers = [], $body = null) {
    $headerLines = [];
    foreach ($headers as $k => $v) {
        $headerLines[] = "$k: $v";
    }

    $options = [
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", $headerLines),
            'ignore_errors' => true,
            'timeout' => 10,
        ],
    ];

    if ($body !== null) {
        $options['http']['content'] = $body;
    }

    $context = stream_context_create($options);
    $raw = @file_get_contents($url, false, $context);
    $respHeaders = function_exists('http_get_last_response_headers')
        ? http_get_last_response_headers()
        : ($http_response_header ?? []);

    $status = 0;
    if (!empty($respHeaders) && preg_match('/\s(\d{3})(?:\s|$)/', $respHeaders[0], $m)) {
        $status = (int) $m[1];
    }

    return [
        'status' => $status,
        'raw' => $raw,
        'json' => is_string($raw) ? json_decode($raw, true) : null,
    ];
}

function assertTest($label, $condition, $detail = '') {
    global $passed, $failed;
    if ($condition) {
        $passed++;
        echo "[PASS] $label\n";
    } else {
        $failed++;
        echo "[FAIL] $label" . ($detail ? " -> $detail" : '') . "\n";
    }
}

function findWalletBalance($walletsData, $walletId) {
    if (!is_array($walletsData)) return null;
    foreach ($walletsData as $w) {
        if ((int) ($w['id'] ?? 0) === (int) $walletId) {
            return (float) $w['balance'];
        }
    }
    return null;
}

$email = 'apitest_' . time() . '@example.com';
$password = 'password123';
$today = date('Y-m-d');
$syncId = 'test-sync-' . time() . '-' . rand(100, 999);

echo "Menjalankan tes API Where'sMyMoney? di $baseUrl\n\n";

// 1. Akses tanpa token harus ditolak 401
$res = httpRequest('GET', "$baseUrl/wallets.php");
assertTest('GET /wallets.php tanpa token -> 401', $res['status'] === 401, "dapat HTTP {$res['status']}");

// 2. Register
$res = httpRequest(
    'POST',
    "$baseUrl/auth.php?action=register",
    ['Content-Type' => 'application/json'],
    json_encode(['name' => 'API Tester', 'email' => $email, 'password' => $password])
);
assertTest('POST register -> 201', $res['status'] === 201, "HTTP {$res['status']} {$res['raw']}");

// 3. Login
$res = httpRequest(
    'POST',
    "$baseUrl/auth.php?action=login",
    ['Content-Type' => 'application/json'],
    json_encode(['email' => $email, 'password' => $password])
);
$token = $res['json']['token'] ?? '';
assertTest('POST login -> 200 & dapat token', $res['status'] === 200 && $token !== '', "HTTP {$res['status']}");

$authJson = [
    'Content-Type' => 'application/json',
    'Authorization' => "Bearer $token",
];
$authForm = [
    'Content-Type' => 'application/x-www-form-urlencoded',
    'Authorization' => "Bearer $token",
];
$authOnly = [
    'Authorization' => "Bearer $token",
];

// 4. Create Wallet
$res = httpRequest(
    'POST',
    "$baseUrl/wallets.php",
    $authJson,
    json_encode(['name' => 'Wallet Tes', 'type' => 'bank', 'balance' => 500000])
);
$walletId = (int) ($res['json']['data']['id'] ?? 0);
assertTest('POST wallets -> 201', $res['status'] === 201 && $walletId > 0, "HTTP {$res['status']} {$res['raw']}");

// 5. Create Category
$res = httpRequest(
    'POST',
    "$baseUrl/categories.php",
    $authJson,
    json_encode(['name' => 'Makan Tes', 'type' => 'expense'])
);
$catId = (int) ($res['json']['data']['id'] ?? 0);
assertTest('POST categories -> 201', $res['status'] === 201 && $catId > 0, "HTTP {$res['status']} {$res['raw']}");

// 6. Create Transaction (expense 25.000)
$res = httpRequest(
    'POST',
    "$baseUrl/transactions.php",
    $authForm,
    http_build_query([
        'wallet_id' => $walletId,
        'category_id' => $catId,
        'type' => 'expense',
        'amount' => 25000,
        'description' => 'Tes makan siang',
        'transaction_date' => $today,
        'client_sync_id' => $syncId,
    ])
);
$txId = (int) ($res['json']['data']['id'] ?? 0);
assertTest('POST transactions -> 201', $res['status'] === 201 && $txId > 0, "HTTP {$res['status']} {$res['raw']}");

// 7. Cek saldo berkurang jadi 475.000
$res = httpRequest('GET', "$baseUrl/wallets.php", $authOnly);
$bal = findWalletBalance($res['json']['data'] ?? [], $walletId);
assertTest('Saldo setelah tambah expense -> 475000', $bal !== null && abs($bal - 475000) < 0.01, "saldo=$bal");

// 8. Cek anti-duplikat offline sync (client_sync_id sama)
$res = httpRequest(
    'POST',
    "$baseUrl/transactions.php",
    $authForm,
    http_build_query([
        'wallet_id' => $walletId,
        'category_id' => $catId,
        'type' => 'expense',
        'amount' => 25000,
        'description' => 'Tes kirim ulang sync',
        'transaction_date' => $today,
        'client_sync_id' => $syncId,
    ])
);
$dupId = (int) ($res['json']['data']['id'] ?? 0);
assertTest('Anti-duplikat client_sync_id -> 200 & ID sama', $res['status'] === 200 && $dupId === $txId, "HTTP {$res['status']} dupId=$dupId");

// 9. Update Transaction (ubah ke 50.000 via POST + _method=PUT)
$res = httpRequest(
    'POST',
    "$baseUrl/transactions.php?id=$txId",
    $authForm,
    http_build_query([
        '_method' => 'PUT',
        'wallet_id' => $walletId,
        'category_id' => $catId,
        'type' => 'expense',
        'amount' => 50000,
        'description' => 'Tes update nominal',
        'transaction_date' => $today,
    ])
);
assertTest('PUT transactions -> 200', $res['status'] === 200, "HTTP {$res['status']} {$res['raw']}");

// 10. Cek saldo setelah edit jadi 450.000
$res = httpRequest('GET', "$baseUrl/wallets.php", $authOnly);
$bal = findWalletBalance($res['json']['data'] ?? [], $walletId);
assertTest('Saldo setelah edit expense -> 450000', $bal !== null && abs($bal - 450000) < 0.01, "saldo=$bal");

// 11. Delete Transaction & cek saldo balik ke 500.000
$res = httpRequest('DELETE', "$baseUrl/transactions.php?id=$txId", $authOnly);
assertTest('DELETE transactions -> 200', $res['status'] === 200, "HTTP {$res['status']}");

$res = httpRequest('GET', "$baseUrl/wallets.php", $authOnly);
$bal = findWalletBalance($res['json']['data'] ?? [], $walletId);
assertTest('Saldo kembali setelah hapus -> 500000', $bal !== null && abs($bal - 500000) < 0.01, "saldo=$bal");

// 12. Bersihkan kategori & wallet tes
$res = httpRequest('DELETE', "$baseUrl/categories.php?id=$catId", $authOnly);
assertTest('DELETE categories -> 200', $res['status'] === 200, "HTTP {$res['status']}");

$res = httpRequest('DELETE', "$baseUrl/wallets.php?id=$walletId", $authOnly);
assertTest('DELETE wallets -> 200', $res['status'] === 200, "HTTP {$res['status']}");

// 13. Logout & pastikan token lama langsung hangus
$res = httpRequest('POST', "$baseUrl/auth.php?action=logout", $authOnly);
assertTest('POST logout -> 200', $res['status'] === 200, "HTTP {$res['status']}");

$res = httpRequest('GET', "$baseUrl/wallets.php", $authOnly);
assertTest('Token setelah logout ditolak -> 401', $res['status'] === 401, "HTTP {$res['status']}");

echo "\nRingkasan: $passed PASS, $failed FAIL\n";
echo "Catatan: akun tes ($email) masih ada di tabel users jika ingin dihapus manual lewat phpMyAdmin.\n";
exit($failed > 0 ? 1 : 0);