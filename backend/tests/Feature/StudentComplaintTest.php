<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StudentComplaintTest extends TestCase
{
    use RefreshDatabase;

    public function test_complaint_without_location_or_photo_is_visible_only_to_its_owner_and_admin(): void
    {
        $student = User::factory()->create();
        $otherStudent = User::factory()->create();
        $admin = User::factory()->create(['role' => 'admin']);
        $studentToken = $student->createToken('test')->plainTextToken;
        $otherToken = $otherStudent->createToken('test')->plainTextToken;
        $adminToken = $admin->createToken('test')->plainTextToken;

        $reportId = $this->withToken($studentToken)->postJson('/api/reports', [
            'type' => 'complaint',
            'category' => 'Perkuliahan & Jadwal',
            'description' => 'Dosen belum hadir pada jadwal kuliah Basis Data kelas A pukul 09.00.',
            'urgency' => 'Tinggi',
        ])->assertCreated()
            ->assertJsonPath('data.type', 'complaint')
            ->assertJsonPath('data.urgency', 'Tinggi')
            ->assertJsonPath('data.status', 'Diajukan')
            ->assertJsonPath('data.gedung', null)
            ->assertJsonPath('data.photo_url', null)
            ->json('data.id');

        $this->app['auth']->forgetGuards();
        $this->withToken($otherToken)->getJson('/api/reports/my-reports')->assertJsonCount(0, 'data');
        $this->withToken($otherToken)->patchJson("/api/admin/reports/{$reportId}/status", ['status' => 'Selesai'])
            ->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)->getJson('/api/admin/reports')
            ->assertOk()->assertJsonPath('data.0.id', $reportId)->assertJsonPath('data.0.type', 'complaint')
            ->assertJsonPath('data.0.urgency', 'Tinggi');

        foreach (['Diverifikasi', 'Diproses', 'Selesai'] as $status) {
            $this->app['auth']->forgetGuards();
            $this->withToken($adminToken)->patchJson("/api/admin/reports/{$reportId}/status", ['status' => $status])
                ->assertOk()->assertJsonPath('data.status', $status);

            $this->app['auth']->forgetGuards();
            $this->withToken($studentToken)->getJson('/api/reports/my-reports')
                ->assertOk()->assertJsonPath('data.0.status', $status);
        }
    }

    public function test_admin_can_add_a_follow_up_after_changing_status(): void
    {
        $student = User::factory()->create();
        $admin = User::factory()->create(['role' => 'admin']);
        $report = $student->reports()->create([
            'type' => 'complaint',
            'category' => 'Perkuliahan & Jadwal',
            'description' => 'Mohon konfirmasi jadwal kelas hari ini.',
            'status' => 'Diverifikasi',
        ]);
        $endpoint = "/api/admin/reports/{$report->id}/status";
        $note = "Dosen berhalangan hadir karena agenda kampus.\nKelas dilanjutkan lewat Zoom pukul 10.00.";

        $this->actingAs($student, 'sanctum')->patchJson($endpoint, ['admin_note' => $note])->assertForbidden();

        $this->actingAs($admin, 'sanctum')->patchJson($endpoint, ['admin_note' => str_repeat('a', 2001)])
            ->assertUnprocessable()->assertJsonValidationErrors('admin_note');
        $this->patchJson($endpoint, ['admin_note' => $note])
            ->assertOk()->assertJsonPath('data.admin_note', $note)->assertJsonPath('data.status', 'Diverifikasi');
        $this->patchJson($endpoint, ['status' => 'Selesai'])
            ->assertOk()->assertJsonPath('data.admin_note', $note);

        $this->actingAs($student, 'sanctum')->getJson('/api/reports/my-reports')
            ->assertOk()->assertJsonPath('data.0.admin_note', $note)->assertJsonPath('data.0.status', 'Selesai')
            ->assertJsonPath('data.0.urgency', 'Sedang');

        $this->actingAs($admin, 'sanctum')->patchJson($endpoint, ['admin_note' => null])
            ->assertOk()->assertJsonPath('data.admin_note', null);
    }

    public function test_only_the_student_owner_can_edit_and_cancel_a_pending_complaint(): void
    {
        $owner = User::factory()->create(['role' => 'mahasiswa']);
        $anotherStudent = User::factory()->create(['role' => 'mahasiswa']);
        $payload = [
            'type' => 'complaint',
            'category' => 'Kebersihan',
            'description' => 'Mohon penanganan sampah yang menumpuk di sekitar kelas.',
        ];

        $this->actingAs($owner, 'sanctum');
        $this->postJson('/api/reports', $payload + ['urgency' => 'Darurat'])
            ->assertUnprocessable()->assertJsonValidationErrors('urgency');
        $reportId = $this->postJson('/api/reports', $payload)->assertCreated()
            ->assertJsonPath('data.urgency', 'Sedang')->json('data.id');
        $endpoint = "/api/reports/{$reportId}";

        $this->actingAs($anotherStudent, 'sanctum')->patchJson($endpoint, ['urgency' => 'Tinggi'])->assertForbidden();
        $this->deleteJson($endpoint)->assertForbidden();

        $this->actingAs($owner, 'sanctum')->patchJson($endpoint, [
            'category' => 'Kenyamanan Ruang',
            'description' => 'Mohon penanganan kebisingan yang mengganggu kegiatan kelas.',
            'urgency' => 'Rendah',
            'status' => 'Selesai',
        ])->assertOk()->assertJsonPath('data.category', 'Kenyamanan Ruang')
            ->assertJsonPath('data.urgency', 'Rendah')->assertJsonPath('data.status', 'Diajukan');
        $this->deleteJson($endpoint)->assertOk();
        $this->getJson('/api/reports/my-reports')->assertJsonCount(0, 'data');

        $verified = $owner->reports()->create($payload + ['status' => 'Diverifikasi']);
        $this->patchJson("/api/reports/{$verified->id}", ['urgency' => 'Tinggi'])->assertUnprocessable();
        $this->deleteJson("/api/reports/{$verified->id}")->assertUnprocessable();
        $this->assertDatabaseHas('reports', ['id' => $verified->id, 'status' => 'Diverifikasi']);
    }

    public function test_facility_reports_keep_the_existing_requirements_and_default_type(): void
    {
        Storage::fake('public');
        $student = User::factory()->create();
        $this->actingAs($student, 'sanctum');

        $payload = [
            'category' => 'AC & Ventilasi',
            'description' => 'AC di ruang kelas mati saat perkuliahan.',
        ];

        $this->postJson('/api/reports', $payload)
            ->assertUnprocessable()->assertJsonValidationErrors(['gedung', 'lantai', 'ruangan', 'photo']);

        $response = $this->post('/api/reports', $payload + [
            'gedung' => 'Gedung A',
            'lantai' => 'Lantai 1',
            'ruangan' => 'Kelas 101',
            'photo' => UploadedFile::fake()->createWithContent('ac.png', base64_decode(
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII='
            )),
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('data.type', 'facility');

        $reportId = $response->json('data.id');
        $this->assertStringEndsWith("/api/reports/{$reportId}/photo", $response->json('data.photo_url'));
        $this->get("/api/reports/{$reportId}/photo")->assertOk()->assertHeader('Content-Type', 'image/png');
    }
}
