<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\WorkflowController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\FormController;
use App\Http\Controllers\FieldController;

/*
|--------------------------------------------------------------------------
| Supplemental actions (must come BEFORE apiResource)
|--------------------------------------------------------------------------
| The dashboard calls POST /{resource}/{id}/finalize
| Keep them above the resource declarations so they take precedence.
| You can wrap these in auth middleware if needed (e.g., ->middleware('auth:sanctum')).
*/
Route::post('workflows/{workflow}/finalize', [WorkflowController::class, 'finalize'])
    ->name('workflows.finalize');

Route::post('tasks/{task}/finalize', [TaskController::class, 'finalize'])
    ->name('tasks.finalize');

Route::post('forms/{form}/finalize', [FormController::class, 'finalize'])
    ->name('forms.finalize');

Route::post('fields/{field}/finalize', [FieldController::class, 'finalize'])
    ->name('fields.finalize');

/*
|--------------------------------------------------------------------------
| RESTful API resources
|--------------------------------------------------------------------------
| These provide index/show/store/update/destroy for each entity.
| Using apiResource is the right choice for APIs.
*/
Route::apiResource('workflows', WorkflowController::class); // store() handles full-structure create, destroy() deletes entire structure
Route::apiResource('tasks', TaskController::class);
Route::apiResource('forms', FormController::class);
Route::apiResource('fields', FieldController::class);
