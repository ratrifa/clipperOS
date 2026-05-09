<?php

use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('account:admin-create
    {--name= : Admin full name}
    {--email= : Admin email}
    {--phone= : Admin phone number}
    {--password= : Admin password}
    {--update : Update existing user when email already exists}',
    function (): int {
        $name = (string) ($this->option('name') ?: $this->ask('Admin name', 'Admin ClipperOS'));
        $email = (string) ($this->option('email') ?: $this->ask('Admin email', 'admin@clipperos.test'));
        $phone = (string) ($this->option('phone') ?: $this->ask('Admin phone', '081100000001'));
        $password = (string) ($this->option('password') ?: $this->secret('Admin password (min 8 chars)'));
        $allowUpdate = (bool) $this->option('update');

        $validator = Validator::make([
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'password' => $password,
        ], [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'max:30'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $existingByEmail = User::where('email', $email)->first();

        if ($existingByEmail && ! $allowUpdate) {
            $this->error("User dengan email {$email} sudah ada. Jalankan lagi dengan --update untuk memperbarui user tersebut.");
            return self::FAILURE;
        }

        $phoneOwner = User::where('phone', $phone)
            ->when($existingByEmail, fn ($query) => $query->whereKeyNot($existingByEmail->getKey()))
            ->first();

        if ($phoneOwner) {
            $this->error("Nomor phone {$phone} sudah dipakai user lain ({$phoneOwner->email}).");
            return self::FAILURE;
        }

        if ($existingByEmail) {
            $existingByEmail->update([
                'name' => $name,
                'phone' => $phone,
                'password' => Hash::make($password),
                'role' => User::ROLE_ADMIN,
                'is_active' => true,
                'email_verified_at' => $existingByEmail->email_verified_at ?? now(),
            ]);

            $this->info("Admin diperbarui: {$existingByEmail->email}");
            return self::SUCCESS;
        }

        $admin = User::create([
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'password' => Hash::make($password),
            'role' => User::ROLE_ADMIN,
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        $this->info("Admin berhasil dibuat: {$admin->email}");
        return self::SUCCESS;
    }
)->purpose('Create or update an admin account from CLI');
