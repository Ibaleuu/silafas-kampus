<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Seed only the production campus admin account (no demo student account).
     */
    public function run(): void
    {
        $adminEmail = env('ADMIN_EMAIL', 'admin@silafas.ac.id');
        $adminName = env('ADMIN_NAME', 'Admin SILAFAS');
        $adminPassword = env('ADMIN_PASSWORD', 'AdminSilafas123!');

        $admin = User::firstOrNew([
            'email' => $adminEmail,
        ]);
        $admin->name = $adminName;
        $admin->password = $adminPassword;
        $admin->role = 'admin';
        $admin->save();
    }
}
