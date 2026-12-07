<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('queue_settings', function (Blueprint $table): void {
            $table->unsignedBigInteger('last_call_event_id')->default(0)->after('last_rotated_counter');
            $table->unsignedBigInteger('last_called_ticket_id')->nullable()->after('last_call_event_id');
        });
    }

    public function down(): void
    {
        Schema::table('queue_settings', function (Blueprint $table): void {
            $table->dropColumn(['last_call_event_id', 'last_called_ticket_id']);
        });
    }
};
