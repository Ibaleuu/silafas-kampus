<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reports', function (Blueprint $table) {
            $table->string('resolution_photo_mime', 100)->nullable()->after('photo_data');
            $table->longText('resolution_photo_data')->nullable()->after('resolution_photo_mime');
            $table->timestamp('admin_updated_at')->nullable()->after('admin_note');
            $table->string('student_rating', 20)->nullable()->after('urgency');
            $table->text('student_feedback')->nullable()->after('student_rating');
        });
    }

    public function down(): void
    {
        Schema::table('reports', function (Blueprint $table) {
            $table->dropColumn([
                'resolution_photo_mime',
                'resolution_photo_data',
                'admin_updated_at',
                'student_rating',
                'student_feedback',
            ]);
        });
    }
};
