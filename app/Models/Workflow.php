<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use App\Contracts\WorkflowComponent;

class Workflow extends Model implements WorkflowComponent
{

    protected $fillable = [
        'name',
        'finalized_by',
    ];

    public function tasks() : HasMany {
        return $this->hasMany(Task::class);
    }

    public function finalize() {
        $this->loadMissing('tasks');
        $this->loadMissing('tasks.forms.fields');

        foreach($this->tasks as $task) {
            $task->finalize();
        }

    }

}
