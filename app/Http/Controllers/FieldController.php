<?php

namespace App\Http\Controllers;

use App\Models\Field;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;

class FieldController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Field::query();

        if ($request->filled('form_id')) {
            $query->where('form_id', $request->integer('form_id'));
        }

        return response()->json($query->paginate(15));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'data_type' => ['required', 'string', 'max:50'],
            'value'     => ['nullable'],
            'name'     => ['required', 'string'],
            'finalized' => ['boolean'],
            'form_id'   => ['required', 'integer', 'exists:forms,id'],
        ]);

        Log::debug('Here is data' . $data['name']);

        $field = Field::create([
            'data_type' => $data['data_type'],
            'name' => $data['name'] ,
            'value'     => $data['value'] ?? null,
            'finalized' => (bool)($data['finalized'] ?? false),
            'form_id'   => $data['form_id'],
        ]);

        return response()->json($field, 201);
    }

    public function show(Field $field): JsonResponse
    {
        return response()->json($field);
    }

    public function update(Request $request, Field $field): JsonResponse
    {
        $data = $request->validate([
            'data_type' => ['sometimes', 'string', 'max:50'],
            'name' => ['sometimes', 'string', 'max:50'],
            'value'     => ['nullable'],
            'finalized' => ['boolean'],
        ]);

        $field->update($data);

        return response()->json($field);
    }

    public function destroy(Field $field): JsonResponse
    {
        $field->delete();

        return response()->json(['message' => 'Field deleted.']);
    }

    public function finalize(Field $field) : JsonResponse {
        $field->finalize();
        return response()->json(['message' => 'Field Finalized']);
    }
}
