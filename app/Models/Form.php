<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use App\Contracts\WorkflowComponent;

class Form extends Model implements WorkflowComponent
{
    protected $fillable = [
        'name',
        'task_id',
    ];

    public function fields() : HasMany {
        return $this->hasMany(Field::class);
    }

    public function finalize() {
        $this->loadMissing('fields');

        foreach($this->fields as $field) {
            $field->finalize();
        }
    }

}

