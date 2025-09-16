<?php

namespace App\Http\Controllers;

use App\Models\Form;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class FormController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Form::query()->with('fields');

        if ($request->filled('task_id')) {
            $query->where('task_id', $request->integer('task_id'));
        }

        return response()->json($query->paginate(15));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'    => ['required', 'string', 'max:255'],
            'task_id' => ['required', 'integer', 'exists:tasks,id'],
        ]);

        $form = Form::create($data);

        return response()->json($form->load('fields'), 201);
    }

    public function show(Form $form): JsonResponse
    {
        return response()->json($form->load('fields'));
    }

    public function update(Request $request, Form $form): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
        ]);

        $form->update($data);

        return response()->json($form->load('fields'));
    }

    /**
     * Delete a form and its fields.
     */
    public function destroy(Form $form): JsonResponse
    {
        DB::transaction(function () use ($form) {
            $form->fields()->delete();
            $form->delete();
        });

        return response()->json(['message' => 'Form and its fields deleted.']);
    }

    public function finalize(Form $form) : JsonResponse {
        $form->finalize();
        return response()->json(['message' => 'Form Finalized']);
    }
}
