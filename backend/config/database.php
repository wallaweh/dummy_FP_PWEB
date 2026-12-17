<?php
$envPath = __DIR__ . '/../.env';

if (!file_exists($envPath)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode(['status' => 'error', 'message' => 'File backend/.env tidak ditemukan']);
    exit;
}

$env = parse_ini_file($envPath);

$origin =$_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = array_filter([$env['FRONTEND_URL'] ?? '',
    'http://localhost:5173',
    'http://localhost:4173',
]);

if ($origin && in_array($origin,$allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: $origin");
} elseif (!empty($env['FRONTEND_URL'])) {
    header("Access-Control-Allow-Origin: " . $env['FRONTEND_URL']);
}

header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

// Jawab preflight request CORS dari browser
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

mysqli_report(MYSQLI_REPORT_OFF);
$conn = mysqli_connect(
    $env['DB_HOST'] ?? 'localhost',$env['DB_USER'] ?? 'root',
    $env['DB_PASS'] ?? '',$env['DB_NAME'] ?? 'fp_financial_tracker'
);

if (!$conn) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Koneksi database gagal']);
    exit;
}

mysqli_set_charset($conn, 'utf8mb4');

function sendJson($code,$payload) {
    http_response_code($code);
    echo json_encode($payload);
    exit;
}

function getJsonBody() {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ?$data : [];
}