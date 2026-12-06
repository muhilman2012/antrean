<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('queue_settings', function (Blueprint $table): void {
            $table->string('bell_sound', 30)->default('classic_chime')->after('voice_enabled');
            $table->string('voice_style', 30)->default('natural')->after('bell_sound');
            $table->string('voice_name', 120)->nullable()->after('voice_style');
            $table->decimal('voice_pitch', 3, 2)->default(1.00)->after('voice_rate');
        });
    }

    public function down(): void
    {
        Schema::table('queue_settings', function (Blueprint $table): void {
            $table->dropColumn(['bell_sound', 'voice_style', 'voice_name', 'voice_pitch']);
        });
    }
};
