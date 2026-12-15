<?php

declare(strict_types=1);

namespace App\Core;

final class Validator
{
    /**
     * @param array<string, mixed> $data
     * @param array<string, string> $rules Rules like "required|string|max:200"
     * @return array<string, mixed>
     */
    public static function validate(array $data, array $rules): array
    {
        $errors = [];
        $clean = [];

        foreach ($rules as $field => $ruleString) {
            $ruleList = array_filter(explode('|', $ruleString));
            $value = $data[$field] ?? null;
            $isRequired = in_array('required', $ruleList, true);
            $isNullable = in_array('nullable', $ruleList, true);

            if (($value === null || $value === '') && !$isRequired) {
                if ($isNullable) {
                    $clean[$field] = null;
                }
                continue;
            }

            if (($value === null || $value === '') && $isRequired) {
                $errors[$field] = 'Este campo es obligatorio.';
                continue;
            }

            foreach ($ruleList as $rule) {
                if ($rule === 'required' || $rule === 'nullable') {
                    continue;
                }
                if ($rule === 'string') {
                    if (!is_scalar($value)) {
                        $errors[$field] = 'Debe ser texto.';
                        break;
                    }
                    $value = trim((string) $value);
                    continue;
                }
                if ($rule === 'int') {
                    if (filter_var($value, FILTER_VALIDATE_INT) === false) {
                        $errors[$field] = 'Debe ser un número entero.';
                        break;
                    }
                    $value = (int) $value;
                    continue;
                }
                if ($rule === 'bool') {
                    if (is_bool($value)) {
                        continue;
                    }
                    $filtered = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                    if ($filtered === null) {
                        $errors[$field] = 'Debe ser verdadero o falso.';
                        break;
                    }
                    $value = $filtered;
                    continue;
                }
                if (str_starts_with($rule, 'max:')) {
                    $max = (int) substr($rule, 4);
                    $len = is_string($value) ? mb_strlen($value) : 0;
                    if (is_string($value) && $len > $max) {
                        $errors[$field] = 'Máximo ' . $max . ' caracteres.';
                        break;
                    }
                    if (is_int($value) && $value > $max) {
                        $errors[$field] = 'Máximo ' . $max . '.';
                        break;
                    }
                    continue;
                }
                if (str_starts_with($rule, 'min:')) {
                    $min = (int) substr($rule, 4);
                    if (is_string($value) && mb_strlen($value) < $min) {
                        $errors[$field] = 'Mínimo ' . $min . ' caracteres.';
                        break;
                    }
                    if (is_int($value) && $value < $min) {
                        $errors[$field] = 'Mínimo ' . $min . '.';
                        break;
                    }
                    continue;
                }
                if (str_starts_with($rule, 'in:')) {
                    $allowed = explode(',', substr($rule, 3));
                    $compare = is_string($value) ? $value : (string) $value;
                    if (!in_array($compare, $allowed, true)) {
                        $errors[$field] = 'Valor no permitido.';
                        break;
                    }
                    continue;
                }
                if ($rule === 'slug') {
                    if (!is_string($value) || !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $value)) {
                        $errors[$field] = 'Slug inválido (solo minúsculas, números y guiones).';
                        break;
                    }
                    continue;
                }
                if ($rule === 'url' || $rule === 'url_or_empty') {
                    if ($rule === 'url_or_empty' && ($value === '' || $value === null)) {
                        $value = '';
                        continue;
                    }
                    if (!is_string($value) || filter_var($value, FILTER_VALIDATE_URL) === false) {
                        $errors[$field] = 'URL inválida.';
                        break;
                    }
                    continue;
                }
                if ($rule === 'date') {
                    if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
                        $errors[$field] = 'Fecha inválida (YYYY-MM-DD).';
                        break;
                    }
                    continue;
                }
            }

            if (!array_key_exists($field, $errors)) {
                $clean[$field] = $value;
            }
        }

        if ($errors !== []) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', $errors);
        }

        return $clean;
    }

    public static function positiveInt(string $value, string $name): int
    {
        if (filter_var($value, FILTER_VALIDATE_INT) === false || (int) $value <= 0) {
            throw new HttpException(400, 'BAD_REQUEST', $name . ' inválido.');
        }
        return (int) $value;
    }
}
