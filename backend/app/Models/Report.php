<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    public const TYPE_FACILITY = 'facility';

    public const TYPE_COMPLAINT = 'complaint';

    public const DEFAULT_URGENCY = 'Sedang';

    public const URGENCIES = ['Rendah', self::DEFAULT_URGENCY, 'Tinggi'];

    protected $fillable = [
        'user_id',
        'type',
        'category',
        'gedung',
        'lantai',
        'ruangan',
        'description',
        'photo_url',
        'photo_mime',
        'photo_data',
        'status',
        'admin_note',
        'urgency',
    ];

    protected $hidden = [
        'photo_data',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
