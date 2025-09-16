<?php

namespace App\Http\Controllers;

use App\Models\Workflow;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;

class WorkflowController extends Controller
{
    /**
     * List workflows (optionally eager-load structure).
     */
    public function index(Request $request): JsonResponse
    {
        $with = $request->boolean('with_structure', false)
            ? ['tasks.forms.fields']
            : [];

        $workflows = Workflow::with($with)->paginate(15);

        return response()->json($workflows);
    }

    /**
     * Create a workflow with its entire structure from one JSON payload.
     *
     * Expected JSON:
     * {
     *   "name": "Onboarding",
     *   "finalized_by": 1, // optional
     *   "tasks": [
     *     {
     *       "title": "Collect Info",
     *       "description": "basic data",
     *       "forms": [
     *         {
     *           "name": "Personal",
     *           "fields": [
     *             {"data_type": "string", "value": "John", "finalized": false},
     *             {"data_type": "date", "value": "1990-01-01", "finalized": true}
     *           ]
     *         }
     *       ]
     *     }
     *   ]
     * }
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'                     => ['required', 'string', 'max:255'],
            'finalized_by'             => ['nullable', 'integer'],
            'tasks'                    => ['required', 'array', 'min:1'],
            'tasks.*.title'            => ['required', 'string', 'max:255'],
            'tasks.*.description'      => ['nullable', 'string'],
            'tasks.*.forms'            => ['nullable', 'array'],
            'tasks.*.forms.*.name'     => ['required', 'string', 'max:255'],
            'tasks.*.forms.*.fields'   => ['nullable', 'array'],
            'tasks.*.forms.*.fields.*.name'  => ['required', 'string', 'max:50'],
            'tasks.*.forms.*.fields.*.data_type'  => ['required', 'string', 'max:50'],
            'tasks.*.forms.*.fields.*.value'      => ['nullable'],
            'tasks.*.forms.*.fields.*.finalized'  => ['boolean'],
        ]);

        $workflow = DB::transaction(function () use ($data) {
            $workflow = Workflow::create([
                'name'         => $data['name'],
                'finalized_by' => $data['finalized_by'] ?? null,
            ]);

            foreach ($data['tasks'] as $taskData) {
                $task = $workflow->tasks()->create([
                    'title'       => $taskData['title'],
                    'description' => $taskData['description'] ?? null,
                ]);

                foreach ($taskData['forms'] ?? [] as $formData) {
                    $form = $task->forms()->create([
                        'name' => $formData['name'],
                    ]);

                    $fields = [];
                    foreach ($formData['fields'] ?? [] as $fieldData) {
                        $fields[] = [
                            'data_type' => $fieldData['data_type'],
                            'value'     => $fieldData['value'] ?? null,
                            'finalized' => (bool)($fieldData['finalized'] ?? false),
                            'name' => $fieldData['name']
                        ];
                    }

                    if (!empty($fields)) {
                        $form->fields()->createMany($fields);
                    }
                }
            }

            return $workflow->load('tasks.forms.fields');
        });

        return response()->json($workflow, 201);
    }

    /**
     * Show a single workflow (optionally with structure).
     */
    public function show(Request $request, Workflow $workflow): JsonResponse
    {
        $with = $request->boolean('with_structure', false)
            ? ['tasks.forms.fields']
            : [];

        $workflow->load($with);

        return response()->json($workflow);
    }

    /**
     * Update top-level workflow fields only (name / finalized_by).
     */
    public function update(Request $request, Workflow $workflow): JsonResponse
    {
        $data = $request->validate([
            'name'         => ['sometimes', 'string', 'max:255'],
            'finalized_by' => ['nullable', 'integer'],
        ]);

        $workflow->update($data);

        return response()->json($workflow);
    }

    /**
     * Delete the workflow and its entire structure (tasks, forms, fields).
     */
    public function destroy(Workflow $workflow): JsonResponse
    {
        DB::transaction(function () use ($workflow) {
            $workflow->load('tasks.forms.fields');

            foreach ($workflow->tasks as $task) {
                foreach ($task->forms as $form) {
                    $form->fields()->delete();
                }
                $task->forms()->delete();
            }
            $workflow->tasks()->delete();
            $workflow->delete();
        });

        return response()->json(['message' => 'Workflow and entire structure deleted.']);
    }


    public function finalize(Workflow $workflow) : JsonResponse {
        $userId = Auth::id();
        $workflow->update(['finalized_by' => $userId]);
        $workflow->finalize();
        return response()->json(['message' => 'Workflow Finalized']);
    }
}
