<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('queue_tickets', function (Blueprint $table): void {
            $table->id();
            $table->date('session_date')->index();
            $table->string('prefix', 10)->default('A');
            $table->unsignedInteger('sequence_number');
            $table->string('ticket_code', 24)->index();
            $table->unsignedTinyInteger('counter_number')->nullable()->index();
            $table->enum('status', ['waiting', 'calling', 'served', 'skipped'])->default('waiting')->index();
            $table->unsignedInteger('call_count')->default(0);
            $table->timestamp('called_at')->nullable()->index();
            $table->timestamp('last_recalled_at')->nullable();
            $table->timestamp('served_at')->nullable();
            $table->string('notes', 120)->nullable();
            $table->timestamps();

            $table->index(['session_date', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('queue_tickets');
    }
};
