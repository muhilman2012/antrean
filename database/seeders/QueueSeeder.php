<?php

namespace Database\Seeders;

use App\Models\Counter;
use App\Models\QueueSetting;
use App\Models\QueueTicket;
use App\Models\User;
use Illuminate\Database\Seeder;

class QueueSeeder extends Seeder
{
    public function run(): void
    {
        $setting = QueueSetting::current();
        $counters = Counter::ensureAllExist()->keyBy('number');

        if (! User::query()->where('role', User::ROLE_ADMIN)->exists()) {
            User::query()->create([
                'name' => 'Administrator',
                'username' => 'admin',
                'email' => 'admin@antrian.local',
                'password' => 'admin123',
                'role' => User::ROLE_ADMIN,
                'counter_id' => null,
            ]);
        }

        for ($i = 1; $i <= 10; $i++) {
            $counter = $counters->get($i);
            if (! $counter) {
                continue;
            }

            $exists = User::query()
                ->where('role', User::ROLE_COUNTER)
                ->where('counter_id', $counter->id)
                ->exists();

            if (! $exists) {
                $username = "konter{$i}";
                $email = "konter{$i}@antrian.local";
                if (User::query()->where('username', $username)->exists()) {
                    $username = "petugas_konter_{$i}";
                    $email = "petugas_konter_{$i}@antrian.local";
                }

                User::query()->create([
                    'name' => "Petugas Konter {$i}",
                    'username' => $username,
                    'email' => $email,
                    'password' => 'konter123',
                    'role' => User::ROLE_COUNTER,
                    'counter_id' => $counter->id,
                ]);
            }
        }

        if (QueueTicket::query()->count() === 0) {
            $today = now()->toDateString();
            for ($i = 0; $i < 3; $i++) {
                $seq = $setting->queue_start_number + $i;
                QueueTicket::query()->create([
                    'session_date' => $today,
                    'prefix' => $setting->queue_prefix,
                    'sequence_number' => $seq,
                    'ticket_code' => $setting->formatTicketCode($seq),
                    'status' => QueueTicket::STATUS_WAITING,
                    'call_count' => 0,
                ]);
            }
        }
    }
}
