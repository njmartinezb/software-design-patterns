<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use App\Contracts\WorkflowComponent;

class Task extends Model implements WorkflowComponent
{
    protected $fillable = [
        'title',
        'workflow_id',
        'description',
    ];

    public function forms() : HasMany {
        return $this->hasMany(Form::class);
    }

    public function finalize() {
        $this->loadMissing('forms');
        $this->loadMissing('forms.fields');

        foreach($this->forms as $form) {
            $form->finalize();
        }
    }
}


