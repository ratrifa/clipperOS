Param(
    [string]$AdminName = "Admin ClipperOS",
    [string]$AdminEmail = "admin@clipperos.test",
    [string]$AdminPhone = "081100000001",

    [string]$MemberName = "John Smith",
    [string]$MemberEmail = "john@clipperos.test",
    [string]$MemberPhone = "081100000002",

    [string]$BarberName = "Marcus Johnson",
    [string]$BarberEmail = "marcus@clipperos.test",
    [string]$BarberPhone = "081100000101",

    [string]$Password = "password"
)

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

function Escape-PhpSingleQuoted([string]$value) {
    return $value.Replace("\\", "\\\\").Replace("'", "\\'")
}

$adminNameEsc = Escape-PhpSingleQuoted $AdminName
$adminEmailEsc = Escape-PhpSingleQuoted $AdminEmail
$adminPhoneEsc = Escape-PhpSingleQuoted $AdminPhone

$memberNameEsc = Escape-PhpSingleQuoted $MemberName
$memberEmailEsc = Escape-PhpSingleQuoted $MemberEmail
$memberPhoneEsc = Escape-PhpSingleQuoted $MemberPhone

$barberNameEsc = Escape-PhpSingleQuoted $BarberName
$barberEmailEsc = Escape-PhpSingleQuoted $BarberEmail
$barberPhoneEsc = Escape-PhpSingleQuoted $BarberPhone

$passwordEsc = Escape-PhpSingleQuoted $Password

$phpTemplate = @'
$admin = \App\Models\User::updateOrCreate(
    ['email' => '{{ADMIN_EMAIL}}'],
    [
        'name' => '{{ADMIN_NAME}}',
        'phone' => '{{ADMIN_PHONE}}',
        'password' => \Illuminate\Support\Facades\Hash::make('{{PASSWORD}}'),
        'role' => \App\Models\User::ROLE_ADMIN,
        'is_active' => true,
        'email_verified_at' => now(),
    ]
);

$member = \App\Models\User::updateOrCreate(
    ['email' => '{{MEMBER_EMAIL}}'],
    [
        'name' => '{{MEMBER_NAME}}',
        'phone' => '{{MEMBER_PHONE}}',
        'password' => \Illuminate\Support\Facades\Hash::make('{{PASSWORD}}'),
        'role' => \App\Models\User::ROLE_CUSTOMER,
        'is_active' => true,
        'email_verified_at' => now(),
    ]
);

\App\Models\Customer::updateOrCreate(
    ['user_id' => $member->id],
    [
        'name' => '{{MEMBER_NAME}}',
        'email' => '{{MEMBER_EMAIL}}',
        'phone' => '{{MEMBER_PHONE}}',
        'member_since' => now()->toDateString(),
        'is_verified' => true,
    ]
);

$barberUser = \App\Models\User::updateOrCreate(
    ['email' => '{{BARBER_EMAIL}}'],
    [
        'name' => '{{BARBER_NAME}}',
        'phone' => '{{BARBER_PHONE}}',
        'password' => \Illuminate\Support\Facades\Hash::make('{{PASSWORD}}'),
        'role' => \App\Models\User::ROLE_BARBER,
        'is_active' => true,
        'email_verified_at' => now(),
    ]
);

\App\Models\Barber::updateOrCreate(
    ['user_id' => $barberUser->id],
    [
        'display_name' => '{{BARBER_NAME}}',
        'phone' => '{{BARBER_PHONE}}',
        'rating' => 5,
        'is_available' => true,
        'bio' => '{{BARBER_NAME}} profile auto-created from terminal script.',
    ]
);

echo "Admin: {{ADMIN_EMAIL}}" . PHP_EOL;
echo "Member: {{MEMBER_EMAIL}}" . PHP_EOL;
echo "Barber: {{BARBER_EMAIL}}" . PHP_EOL;
echo "Password: {{PASSWORD}}" . PHP_EOL;
'@

$php = $phpTemplate
$php = $php.Replace("{{ADMIN_NAME}}", $adminNameEsc)
$php = $php.Replace("{{ADMIN_EMAIL}}", $adminEmailEsc)
$php = $php.Replace("{{ADMIN_PHONE}}", $adminPhoneEsc)
$php = $php.Replace("{{MEMBER_NAME}}", $memberNameEsc)
$php = $php.Replace("{{MEMBER_EMAIL}}", $memberEmailEsc)
$php = $php.Replace("{{MEMBER_PHONE}}", $memberPhoneEsc)
$php = $php.Replace("{{BARBER_NAME}}", $barberNameEsc)
$php = $php.Replace("{{BARBER_EMAIL}}", $barberEmailEsc)
$php = $php.Replace("{{BARBER_PHONE}}", $barberPhoneEsc)
$php = $php.Replace("{{PASSWORD}}", $passwordEsc)

$output = $php | php artisan tinker 2>&1
$output | Write-Output

$hasRuntimeError = $output | Select-String -Pattern 'Exception|Parse error|SQLSTATE|ERROR' -SimpleMatch -Quiet
if ($LASTEXITCODE -ne 0 -or $hasRuntimeError) {
    throw "Failed to create accounts. Check error output above."
}

Write-Host "Done. Accounts created or updated successfully." -ForegroundColor Green
