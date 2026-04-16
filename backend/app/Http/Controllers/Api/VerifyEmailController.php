<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Foundation\Auth\EmailVerificationRequest;
use Illuminate\Http\JsonResponse;

class VerifyEmailController extends Controller
{
    public function __invoke(EmailVerificationRequest $request): JsonResponse
    {
        if ($request->user()->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Email already verified.',
            ]);
        }

        $request->fulfill();

        if ($request->user()->customer) {
            $request->user()->customer->forceFill([
                'is_verified' => true,
            ])->save();
        }

        return response()->json([
            'message' => 'Email verified successfully.',
        ]);
    }
}
