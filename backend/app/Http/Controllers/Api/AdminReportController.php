<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Report;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class AdminReportController extends Controller
{
    private const STATUSES = [
        'Diajukan',
        'Diverifikasi',
        'Diproses',
        'Selesai',
    ];

    public function index(Request $request): JsonResponse
    {
        $validator = Validator::make($request->query(), [
            'status' => ['sometimes', 'nullable', 'string', Rule::in(self::STATUSES)],
            'gedung' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Filter laporan tidak valid.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $filters = $validator->validated();

        $reports = Report::query()
            ->with('user:id,name,email')
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['gedung'] ?? null, fn ($query, $gedung) => $query->where('gedung', $gedung))
            ->latest()
            ->get()
            ->map(fn (Report $report) => $this->formatReport($report, $request))
            ->values();

        return response()->json([
            'message' => 'Daftar seluruh laporan berhasil diambil.',
            'data' => $reports,
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'status' => [Rule::requiredIf(! $request->has('admin_note')), 'filled', 'string', Rule::in(self::STATUSES)],
            'admin_note' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ], [
            'admin_note.string' => 'Keterangan admin harus berupa teks.',
            'admin_note.max' => 'Keterangan admin maksimal 2.000 karakter.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Perubahan laporan tidak valid.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $report = DB::transaction(function () use ($validator, $id) {
            $report = Report::query()->lockForUpdate()->find($id);
            if ($report) {
                $report->update($validator->validated());
                $report->load('user:id,name,email');
            }

            return $report;
        });

        if (! $report) {
            return response()->json([
                'message' => 'Laporan tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'message' => 'Perubahan laporan berhasil disimpan.',
            'data' => $this->formatReport($report, $request),
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        $report = Report::query()->find($id);
        if (! $report) {
            return response()->json([
                'message' => 'Laporan tidak ditemukan.',
            ], 404);
        }

        $report->delete();

        return response()->json([
            'message' => 'Laporan berhasil dihapus.',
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
            'user' => $report->user ? [
                'id' => $report->user->id,
                'name' => $report->user->name,
                'email' => $report->user->email,
            ] : null,
            'created_at' => $report->created_at,
            'updated_at' => $report->updated_at,
        ];
    }
}
