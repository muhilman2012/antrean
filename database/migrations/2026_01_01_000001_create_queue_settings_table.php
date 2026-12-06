<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('queue_settings', function (Blueprint $table): void {
            $table->id();
            $table->string('app_title', 120)->default('Pelayanan Terpadu');
            $table->string('app_subtitle', 180)->default('Sistem Pemanggilan Antrian Bergilir');
            $table->string('logo_path')->nullable();
            $table->string('queue_prefix', 10)->default('A');
            $table->unsignedTinyInteger('queue_digits')->default(3);
            $table->unsignedInteger('queue_start_number')->default(1);
            $table->unsignedTinyInteger('active_counters')->default(4);
            $table->string('counter_label', 40)->default('Konter');
            $table->json('counter_names')->nullable();
            $table->text('ticker_text')->nullable();
            $table->boolean('voice_enabled')->default(true);
            $table->decimal('voice_rate', 3, 2)->default(0.95);
            $table->unsignedTinyInteger('last_rotated_counter')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('queue_settings');
    }
};
