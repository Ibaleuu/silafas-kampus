<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Report;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $type = $request->input('type', Report::TYPE_FACILITY);
        $isFacility = $type === Report::TYPE_FACILITY;

        $validated = $request->validate([
            'type' => ['sometimes', 'required', 'string', Rule::in([Report::TYPE_FACILITY, Report::TYPE_COMPLAINT])],
            'category' => ['required', 'string', 'max:255'],
            'gedung' => [Rule::requiredIf($isFacility), 'nullable', 'string', 'max:255'],
            'lantai' => [Rule::requiredIf($isFacility), 'nullable', 'string', 'max:255'],
            'ruangan' => [Rule::requiredIf($isFacility), 'nullable', 'string', 'max:255'],
            'description' => ['required', 'string'],
            'urgency' => ['sometimes', 'required', 'string', Rule::in(Report::URGENCIES)],
            'photo' => [Rule::requiredIf($isFacility), Rule::prohibitedIf(! $isFacility), 'nullable', 'image', 'mimes:jpg,jpeg,png', 'max:2048'],
        ]);

        $photoFile = $request->file('photo');
        $photoMime = null;
        $photoData = null;

        if ($photoFile !== null) {
            $rawContents = file_get_contents($photoFile->getRealPath());
            abort_if($rawContents === false, 500, 'Foto gagal dibaca. Silakan coba lagi.');
            $photoMime = $photoFile->getMimeType() ?: 'image/jpeg';
            $photoData = base64_encode($rawContents);
        }

        $report = $request->user()->reports()->create([
            'type' => $type,
            'category' => $validated['category'],
            'gedung' => $validated['gedung'] ?? null,
            'lantai' => $validated['lantai'] ?? null,
            'ruangan' => $validated['ruangan'] ?? null,
            'description' => $validated['description'],
            'urgency' => $validated['urgency'] ?? Report::DEFAULT_URGENCY,
            'photo_url' => null,
            'photo_mime' => $photoMime,
            'photo_data' => $photoData,
            'status' => 'Diajukan',
        ]);

        return response()->json([
            'message' => 'Laporan berhasil dibuat.',
            'data' => $this->formatReport($report, $request),
        ], 201);
    }

    public function photo(int $id): Response|StreamedResponse
    {
        $report = Report::query()->findOrFail($id);

        if ($report->photo_data) {
            $binary = base64_decode($report->photo_data, true);
            abort_if($binary === false, 404);

            return response($binary, 200, [
                'Content-Type' => $report->photo_mime ?: 'image/jpeg',
                'Cache-Control' => 'public, max-age=31536000, immutable',
            ]);
        }

        if ($report->photo_url && Storage::disk('public')->exists($report->photo_url)) {
            return Storage::disk('public')->response($report->photo_url);
        }

        abort(404, 'Foto laporan tidak ditemukan.');
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $report = DB::transaction(function () use ($request, $id) {
            $report = $this->editableComplaint($request, $id);
            $validated = $request->validate([
                'category' => ['sometimes', 'required', 'string', 'max:255'],
                'description' => ['sometimes', 'required', 'string'],
                'urgency' => ['sometimes', 'required', 'string', Rule::in(Report::URGENCIES)],
            ]);

            $report->update($validated);

            return $report;
        });

        return response()->json([
            'message' => 'Keluhan berhasil diperbarui.',
            'data' => $this->formatReport($report, $request),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        DB::transaction(fn () => $this->editableComplaint($request, $id)->delete());

        return response()->json(['message' => 'Keluhan berhasil dibatalkan.']);
    }

    private function editableComplaint(Request $request, int $id): Report
    {
        $report = Report::query()->lockForUpdate()->findOrFail($id);
        abort_unless(
            $request->user()->role === 'mahasiswa' && $report->user_id === $request->user()->id,
            403,
            'Anda hanya dapat mengelola keluhan sendiri.'
        );
        abort_unless(
            $report->type === Report::TYPE_COMPLAINT && $report->status === 'Diajukan',
            422,
            'Hanya keluhan yang masih menunggu verifikasi yang dapat diubah atau dibatalkan.'
        );

        return $report;
    }

    public function myReports(Request $request): JsonResponse
    {
        $reports = $request->user()
            ->reports()
            ->latest()
            ->get()
            ->map(fn(Report $report) => $this->formatReport($report, $request))
            ->values();

        return response()->json([
            'message' => 'Daftar laporan berhasil diambil.',
            'data' => $reports,
        ]);
    }

    private function formatReport(Report $report, Request $request): array
    {
        $photoUrl = null;
        if ($report->photo_data) {
            $photoUrl = $request->getSchemeAndHttpHost() . '/api/reports/' . $report->id . '/photo';
        } elseif ($report->photo_url) {
            $photoUrl = $request->getSchemeAndHttpHost() . '/storage/' . $report->photo_url;
        }

        return [
            'id' => $report->id,
            'user_id' => $report->user_id,
            'type' => $report->type,
            'category' => $report->category,
            'gedung' => $report->gedung,
            'lantai' => $report->lantai,
            'ruangan' => $report->ruangan,
            'description' => $report->description,
            'photo_url' => $photoUrl,
            'status' => $report->status,
            'admin_note' => $report->admin_note,
            'urgency' => $report->urgency,
            'created_at' => $report->created_at,
            'updated_at' => $report->updated_at,
        ];
    }
}
