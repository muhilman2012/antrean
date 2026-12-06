<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('username', 60)->nullable()->unique()->after('name');
            $table->string('role', 20)->default('counter')->index()->after('password');
            $table->foreignId('counter_id')
                ->nullable()
                ->after('role')
                ->constrained('counters')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('counter_id');
            $table->dropColumn(['username', 'role']);
        });
    }
};
