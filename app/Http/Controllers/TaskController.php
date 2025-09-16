<?php

namespace App\Http\Controllers;

use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class TaskController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Task::query()->with('forms');

        if ($request->filled('workflow_id')) {
            $query->where('workflow_id', $request->integer('workflow_id'));
        }

        return response()->json($query->paginate(15));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title'       => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'workflow_id' => ['required', 'integer', 'exists:workflows,id'],
        ]);

        $task = Task::create($data);

        return response()->json($task->load('forms'), 201);
    }

    public function show(Task $task): JsonResponse
    {
        return response()->json($task->load('forms'));
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $data = $request->validate([
            'title'       => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ]);

        $task->update($data);

        return response()->json($task->load('forms'));
    }

    /**
     * Delete a task and its children (forms + fields).
     */
    public function destroy(Task $task): JsonResponse
    {
        DB::transaction(function () use ($task) {
            $task->load('forms.fields');
            foreach ($task->forms as $form) {
                $form->fields()->delete();
            }
            $task->forms()->delete();
            $task->delete();
        });

        return response()->json(['message' => 'Task and its children deleted.']);
    }


    public function finalize(Task $task) : JsonResponse {
        $task->finalize();
        return response()->json(['message' => 'Task Finalized']);
    }
}
