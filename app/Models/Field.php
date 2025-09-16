<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use App\Contracts\WorkflowComponent;

class Field extends Model implements WorkflowComponent
{
    protected $fillable = [
        'name',
        'data_type',
        'value',
        'finalized',
        'form_id',
    ];

    public function form(): BelongsTo {
        return $this->belongsTo(Form::class);
    }

    public function finalize() : void{
        $this->finalized = true;
        $this->save();
    }
}



