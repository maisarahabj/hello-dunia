# Workbook/live database differences

Source: `t3.xlsx`, activities worksheet. This records the pre-execution comparison; the approved migration has since been applied (see VERIFICATION.md). Blank optional cells normalize to SQL NULL.

The first four activities update learn_content only. Other differences below are deliberately preserved. Both Level 3 placeholders are proposed for replacement, with is_active=false pending implementation.

## L1P1

Changed fields: learn_content.

Learning content: 7 ordered JSON blocks. Full content is in `workbook-activities.json`.

## L1P2

Changed fields: learn_content.

Learning content: 7 ordered JSON blocks. Full content is in `workbook-activities.json`.

## L2P1

Changed fields: learn_content, game_config.

Learning content: 12 ordered JSON blocks. Full content is in `workbook-activities.json`.

### game_config

Live:
```json
{
  "slots": [
    {
      "id": "int",
      "label": "int",
      "capacity": 1
    },
    {
      "id": "double",
      "label": "double",
      "capacity": 1
    },
    {
      "id": "String",
      "label": "String",
      "capacity": 1
    },
    {
      "id": "boolean",
      "label": "boolean",
      "capacity": 1
    }
  ],
  "tokens": [
    {
      "id": "whole_number",
      "label": "50",
      "value": 50,
      "java_type": "int"
    },
    {
      "id": "decimal_number",
      "label": "3.14",
      "value": 3.14,
      "java_type": "double"
    },
    {
      "id": "text",
      "label": "\"Dunia\"",
      "value": "Dunia",
      "java_type": "String"
    },
    {
      "id": "truth_value",
      "label": "true",
      "value": true,
      "java_type": "boolean"
    }
  ],
  "execution": {
    "runs_java": false
  },
  "scene_key": "data_type_matching",
  "design_note": "Confirmed against the supplied W1-L2-P1 Figma export and assets: int 50, double 3.14, String \"Dunia\", boolean true.",
  "interaction": {
    "match_by": "java_type",
    "allow_retry": true,
    "on_incorrect_drop": "return_to_start_with_explanation"
  },
  "schema_version": 2,
  "implementation_status": "proposed_requires_scene_implementation"
}
```

Workbook:
```json
{
  "schema_version": 2,
  "scene_key": "data_type_matching",
  "implementation_status": "proposed_requires_scene_implementation",
  "design_note": "No L2P1 screen was supplied. These four example blocks are proposed from the lesson text; confirm them against final assets.",
  "tokens": [
    {
      "id": "whole_number",
      "label": "10",
      "java_type": "int",
      "value": 10
    },
    {
      "id": "decimal_number",
      "label": "3.14",
      "java_type": "double",
      "value": 3.14
    },
    {
      "id": "text",
      "label": "\"Dunia\"",
      "java_type": "String",
      "value": "Dunia"
    },
    {
      "id": "truth_value",
      "label": "true",
      "java_type": "boolean",
      "value": true
    }
  ],
  "slots": [
    {
      "id": "int",
      "label": "int",
      "capacity": 1
    },
    {
      "id": "double",
      "label": "double",
      "capacity": 1
    },
    {
      "id": "String",
      "label": "String",
      "capacity": 1
    },
    {
      "id": "boolean",
      "label": "boolean",
      "capacity": 1
    }
  ],
  "interaction": {
    "match_by": "java_type",
    "on_incorrect_drop": "return_to_start_with_explanation",
    "allow_retry": true
  },
  "execution": {
    "runs_java": false
  }
}
```

## L2P2

Changed fields: learn_content, starter_code, game_config, validation_rules.

Learning content: 8 ordered JSON blocks. Full content is in `workbook-activities.json`.

### starter_code

Live:
```json
"public class Main {\n    public static void main(String[] args) {\n        // Declare the five variables here, following Your Task.\n        \n    }\n}\n"
```

Workbook:
```json
"public class Main {\n    public static void main(String[] args) {\n        // Declare the five variables here, following Your Task.\n\n        // Keep these lines: Hello Dunia reads the reported values.\n        System.out.println(\"avatarX=\" + avatarX);\n        System.out.println(\"avatarY=\" + avatarY);\n        System.out.println(\"avatarName=\" + avatarName);\n        System.out.println(\"moveSpeed=\" + moveSpeed);\n        System.out.println(\"isVisible=\" + isVisible);\n    }\n}"
```

### game_config

Live:
```json
{
  "bridge": {
    "format": "trusted_binary_v1",
    "source": "backend_gameState",
    "required_keys": [
      "avatarX",
      "avatarY",
      "avatarName",
      "moveSpeed",
      "isVisible"
    ],
    "controlled_template": "variables_main_v1",
    "apply_values_even_if_task_targets_not_met": true,
    "apply_only_after_successful_run_and_valid_payload": true
  },
  "canvas": {
    "ground_y": 240,
    "x_increases": "right",
    "y_increases": "down",
    "avatar_origin": [
      0.5,
      1
    ],
    "logical_width": 480,
    "logical_height": 264,
    "physics_enabled": false,
    "coordinate_origin": "top_left"
  },
  "editor": {
    "language": "java",
    "file_name": "Main.java",
    "run_button_label": "RUN",
    "starter_code_source": "activities.starter_code"
  },
  "feedback": {
    "show_guidance": true,
    "show_runtime_errors": true,
    "show_compiler_errors": true
  },
  "movement": {
    "input": "focused_canvas_left_right_arrows",
    "enabled": true,
    "speed_unit": "logical_pixels_per_60fps_frame",
    "stop_button": true
  },
  "execution": {
    "run_mode": "compile_then_execute",
    "requires_backend_runner": true
  },
  "scene_key": "avatar_variables",
  "navigation": {
    "back_button_label": "BACK TO PHASE 1",
    "next_button_label": "NEXT"
  },
  "schema_version": 2,
  "implementation_status": "implemented_controlled_harness"
}
```

Workbook:
```json
{
  "schema_version": 2,
  "scene_key": "avatar_variables",
  "implementation_status": "proposed_requires_java_runner_and_scene_adapter",
  "editor": {
    "language": "java",
    "file_name": "Main.java",
    "starter_code_source": "activities.starter_code",
    "run_button_label": "RUN"
  },
  "canvas": {
    "logical_width": 640,
    "logical_height": 360,
    "scale_mode": "fit",
    "coordinate_origin": "top_left",
    "x_increases": "right",
    "y_increases": "down",
    "avatar_origin": [
      0.5,
      1
    ],
    "ground_y": 240,
    "physics_enabled": false,
    "layout_note": "Proposed logical coordinates. Confirm against final Phaser scene; scale the whole scene uniformly."
  },
  "bridge": {
    "source": "java_stdout",
    "format": "one_key_value_per_line",
    "delimiter": "=",
    "split_on_first_delimiter_only": true,
    "required_keys": [
      "avatarX",
      "avatarY",
      "avatarName",
      "moveSpeed",
      "isVisible"
    ],
    "reject_missing_duplicate_or_unknown_keys": true,
    "reject_non_finite_numbers": true,
    "avatar_name_must_be_single_line": true,
    "bindings": {
      "avatarX": "avatar.x",
      "avatarY": "avatar.y",
      "avatarName": "name_label.text",
      "moveSpeed": "avatar.data.moveSpeed",
      "isVisible": "avatar_and_name_label.visible"
    },
    "apply_only_after_successful_run_and_valid_payload": true,
    "apply_values_even_if_task_targets_not_met": true
  },
  "movement": {
    "enabled": false
  },
  "feedback": {
    "show_compiler_errors": true,
    "show_runtime_errors": true,
    "show_guidance": true
  },
  "navigation": {
    "back_button_label": "BACK TO PHASE 1",
    "next_button_label": "NEXT"
  },
  "execution": {
    "run_mode": "compile_then_execute",
    "requires_backend_runner": true
  }
}
```

### validation_rules

Live:
```json
{
  "kind": "java_variables_and_trusted_state",
  "score": 100,
  "completion": {
    "preserve_once_completed": true,
    "allow_experimentation_after_completion": true
  },
  "source_check": {
    "scope": "main_method",
    "method": "controlled declaration grammar plus trusted typed Java harness",
    "required": true,
    "implementation_note": "Stdout alone cannot prove variable names or declared types. Implement this check before claiming full concept validation; do not use simple substring matching.",
    "reject_comment_or_string_matches": true,
    "require_reported_values_from_named_variables": true
  },
  "schema_version": 2,
  "checkpoint_policy": "none",
  "numeric_tolerance": 1e-06,
  "string_comparison": "case_and_space_sensitive",
  "required_variables": [
    {
      "name": "avatarX",
      "java_type": "int",
      "expected_value": 80
    },
    {
      "name": "avatarY",
      "java_type": "int",
      "expected_value": 240
    },
    {
      "name": "avatarName",
      "java_type": "String",
      "expected_value": "Hello Dunia"
    },
    {
      "name": "moveSpeed",
      "java_type": "double",
      "expected_value": 3.5
    },
    {
      "name": "isVisible",
      "java_type": "boolean",
      "expected_value": true
    }
  ],
  "implementation_status": "implemented_separate_backend_validator_no_progress_writes",
  "require_compile_success": true,
  "require_runtime_success": true,
  "require_valid_bridge_payload": true
}
```

Workbook:
```json
{
  "schema_version": 2,
  "kind": "java_variables_and_reported_state",
  "implementation_status": "specification_not_implemented",
  "require_compile_success": true,
  "require_runtime_success": true,
  "require_valid_bridge_payload": true,
  "required_variables": [
    {
      "name": "avatarX",
      "java_type": "int",
      "expected_value": 80
    },
    {
      "name": "avatarY",
      "java_type": "int",
      "expected_value": 240
    },
    {
      "name": "avatarName",
      "java_type": "String",
      "expected_value": "Hello Dunia"
    },
    {
      "name": "moveSpeed",
      "java_type": "double",
      "expected_value": 3.5
    },
    {
      "name": "isVisible",
      "java_type": "boolean",
      "expected_value": true
    }
  ],
  "source_check": {
    "required": true,
    "scope": "main_method",
    "method": "Java parser or compiler analysis plus trusted instrumentation",
    "reject_comment_or_string_matches": true,
    "require_reported_values_from_named_variables": true,
    "implementation_note": "Stdout alone cannot prove variable names or declared types. Implement this check before claiming full concept validation; do not use simple substring matching."
  },
  "numeric_tolerance": 1e-06,
  "string_comparison": "case_and_space_sensitive",
  "completion": {
    "preserve_once_completed": true,
    "allow_experimentation_after_completion": true
  },
  "checkpoint_policy": "none",
  "score": 100
}
```

## L3P1

Changed fields: prerequisite_activity_id, title, learn_content, task_goal, task_steps, task_desc, game_config, validation_rules, is_active.

### prerequisite_activity_id

Live:
```json
null
```

Workbook:
```json
"L2P2"
```

### title

Live:
```json
"CONTENT PENDING — L3P1"
```

Workbook:
```json
"Convert numerical values"
```

Learning content: 22 ordered JSON blocks. Full content is in `workbook-activities.json`.

### task_goal

Live:
```json
null
```

Workbook:
```json
"Convert numerical values into different data types using the processing machine."
```

### task_steps

Live:
```json
null
```

Workbook:
```json
"Find the numerical input field below the processing machine.\nEnter a whole number between 0 and 10.\nClick DATA TYPE and select DOUBLE. Observe how the whole number is represented as a decimal value.\nEnter a decimal number between 0 and 10. Open the data type selector and select FLOAT. Observe how the result is displayed.\nEnter a decimal number containing a non-zero fractional part, such as 5.3.\nSelect INT and observe the conversion animation. Notice how the whole-number result and fractional part travel along separate pathways.\nRepeat the INT conversion using another decimal number, such as 5.9. Observe whether the result is truncated or rounded."
```

### task_desc

Live:
```json
null
```

Workbook:
```json
"The processing machine converts your input according to the selected target data type.\n\nWhen converting a decimal value into an int, the whole-number result appears on the green output platform, while the removed fractional part travels along the secondary pathway.\n\nThis demonstrates truncation rather than rounding.\n\nThe secondary pathway is a visual teaching aid. Java does not store the removed fractional part separately.\n\nComplete the required conversions to unlock Phase 2."
```

### game_config

Live:
```json
null
```

Workbook:
```json
{
  "schema_version": 2,
  "scene_key": "type_casting_processor",
  "implementation_status": "proposed_requires_scene_implementation",
  "ui": {
    "input_placeholder": "Number between 0-10 (decimals accepted)",
    "selector_label": "DATA TYPE",
    "target_types": [
      "float",
      "double",
      "int"
    ],
    "selected_type_replaces_label": true,
    "next_button_label": "PHASE 2",
    "show_equivalent_java": true
  },
  "input": {
    "min": 0,
    "max": 10,
    "inclusive": true,
    "max_decimal_places": 2,
    "format": "unsigned decimal notation; normalize leading zeros before generating Java literals",
    "infer_source_type": {
      "whole_number_without_decimal_point": "int",
      "with_decimal_point": "double"
    },
    "reject_invalid_input": true
  },
  "interaction": {
    "trigger": "target_type_selected_with_valid_input",
    "allow_reselect_same_type": true,
    "on_input_change": "clear_previous_result",
    "allow_retry": true,
    "disable_controls_during_animation": true
  },
  "conversion": {
    "int": "truncate_toward_zero",
    "float": "binary32_rounding",
    "double": "binary64_conversion",
    "explicit_cast_when_required": true,
    "format_output": "Java-style decimal display; retain .0 for integral floating-point values; do not claim exact representation"
  },
  "animation": {
    "input": "number_tiles",
    "processor": "central_machine",
    "output": "green_platform",
    "fraction_path": "secondary_path_to_red_tile",
    "fraction_path_condition": "target_type_is_int_and_fraction_nonzero",
    "fraction_display": "decimal difference based on entered text; teaching metaphor only",
    "float_double_fraction_path": false,
    "completion_event": "conversion_animation_completed"
  },
  "execution": {
    "runs_java": false,
    "mode": "deterministic_simulation",
    "scope": "supported_decimal_inputs_only"
  }
}
```

### validation_rules

Live:
```json
null
```

Workbook:
```json
{
  "schema_version": 2,
  "kind": "type_conversion_missions",
  "implementation_status": "specification_not_implemented",
  "count_scope": "current_activity_attempt",
  "count_event": "conversion_animation_completed",
  "require_valid_input": true,
  "required_missions": [
    {
      "id": "widen_int_to_double",
      "source_type": "int",
      "target_type": "double",
      "require_success": true
    },
    {
      "id": "decimal_to_float",
      "source_type": "double",
      "target_type": "float",
      "require_nonzero_fraction": true,
      "require_success": true
    },
    {
      "id": "decimal_to_int",
      "source_type": "double",
      "target_type": "int",
      "require_nonzero_fraction": true,
      "require_success": true
    },
    {
      "id": "truncation_not_rounding",
      "source_type": "double",
      "target_type": "int",
      "fraction_min_inclusive": 0.5,
      "require_distinct_input_from": "decimal_to_int",
      "require_success": true
    }
  ],
  "mission_credit": "match first unmet eligible mission in listed order; one event per mission; retries allowed",
  "require_all_missions": true,
  "checkpoint_policy": "none",
  "completion": {
    "preserve_once_completed": true,
    "allow_experimentation_after_completion": true
  },
  "score": 100
}
```

### is_active

Live:
```json
false
```

Workbook:
```json
true
```

## L3P2

Changed fields: prerequisite_activity_id, title, learn_content, task_goal, task_steps, task_desc, starter_code, game_config, validation_rules, is_active.

### prerequisite_activity_id

Live:
```json
null
```

Workbook:
```json
"L3P1"
```

### title

Live:
```json
"CONTENT PENDING — L3P2"
```

Workbook:
```json
"Configure player health"
```

Learning content: 34 ordered JSON blocks. Full content is in `workbook-activities.json`.

### task_goal

Live:
```json
null
```

Workbook:
```json
"Convert your player's health into different numerical data types using Java and observe the changes in the game canvas."
```

### task_steps

Live:
```json
null
```

Workbook:
```json
"Find the calculatedHealth variable in the starter code. It contains the double value 60.5.\nDeclare an int variable named health. Use an explicit cast to convert calculatedHealth into an int.\nPress RUN. Observe the original health and the converted health in the game canvas.\nChange calculatedHealth to 60.9 and run the program again. Observe whether the result becomes 60 or 61.\nChange calculatedHealth to 45.5.\nChange the health variable's data type from int to float. Update the explicit cast to match the new target type.\nPress RUN and observe whether the fractional part is retained.\nChange calculatedHealth into an int variable containing the value 75.\nChange the health variable's data type to double and remove the explicit cast.\nPress RUN. Observe how Java automatically converts the whole number into a double."
```

### task_desc

Live:
```json
null
```

Workbook:
```json
"Observe your player's health\n\nThe calculatedHealth variable represents the original health value. The health variable stores the converted value.\n\nHello Dunia reads both values reported by the Java program and updates the player's health display in the game canvas.\n\nEach full heart represents 10% health. When a fractional value is converted into an int, the fractional part is removed from the converted result. The original variable remains unchanged.\n\nConverting a value into float or double allows fractional values to be represented, although the two data types have different numerical precision.\n\nKeep the supplied output statements so Hello Dunia can receive both health values. The starter program will not compile until you declare the health variable.\n\nUse health values between 0 and 100. Complete the four required runs (60.5 to int, 60.9 to int, 45.5 to float, and 75 to double) before proceeding to the next level.\n\nExperiment further: try other health values. Remove a required explicit cast from a double-to-int conversion and run the program. Observe the compilation error, then restore the cast. You may experiment after completion without losing your completed status."
```

### starter_code

Live:
```json
null
```

Workbook:
```json
"public class Main {\n    public static void main(String[] args) {\n\n        double calculatedHealth = 60.5;\n\n        // Declare and convert the health variable here.\n\n\n        // Keep these output statements.\n        System.out.println(\"originalHealth=\" + calculatedHealth);\n        System.out.println(\"health=\" + health);\n    }\n}"
```

### game_config

Live:
```json
null
```

Workbook:
```json
{
  "schema_version": 2,
  "scene_key": "avatar_health_casting",
  "implementation_status": "proposed_requires_java_runner_scene_adapter_and_source_analysis",
  "editor": {
    "language": "java",
    "file_name": "Main.java",
    "starter_code_source": "activities.starter_code",
    "run_button_label": "RUN"
  },
  "canvas": {
    "reuse_scene": "avatar_variables",
    "layout": "existing_2d_platformer",
    "movement_enabled": false,
    "preserve_avatar_and_background": true
  },
  "hud": {
    "heart_count": 10,
    "max_health": 100,
    "percent_per_heart": 10,
    "fill_mode": "left_to_right_mask",
    "fill_formula": "clamp(health / 10 - heartIndex, 0, 1)",
    "heart_index_base": 0,
    "show_original_and_converted_values": true,
    "show_original_and_converted_types_when_verified": true,
    "animate_from_original_to_converted": true,
    "show_removed_percentage_points_for_int_cast": true,
    "preserve_numeric_label_precision": true,
    "zero_health_behavior": "empty_hearts_only"
  },
  "bridge": {
    "source": "java_stdout",
    "format": "one_key_value_per_line",
    "delimiter": "=",
    "required_keys": [
      "originalHealth",
      "health"
    ],
    "reject_missing_duplicate_or_unknown_keys": true,
    "reject_non_finite_numbers": true,
    "min_health": 0,
    "max_health": 100,
    "apply_only_after_successful_run_and_valid_payload": true,
    "apply_values_even_if_task_targets_not_met": true,
    "type_source": "trusted Java source/compiler analysis; never infer declared types from printed formatting",
    "on_invalid_or_failed_run": "retain_last_successful_HUD_and_show_error; cancel pending animation",
    "bindings": {
      "originalHealth": "hud.originalHealth",
      "health": "hud.convertedHealth"
    }
  },
  "feedback": {
    "show_compiler_errors": true,
    "show_runtime_errors": true,
    "show_guidance": true,
    "show_mission_progress": true
  },
  "navigation": {
    "back_button_label": "BACK TO PHASE 1",
    "next_button_label": "NEXT"
  },
  "execution": {
    "run_mode": "compile_then_execute",
    "requires_backend_runner": true
  }
}
```

### validation_rules

Live:
```json
null
```

Workbook:
```json
{
  "schema_version": 2,
  "kind": "java_health_conversion_missions",
  "implementation_status": "specification_not_implemented",
  "require_compile_success": true,
  "require_runtime_success": true,
  "require_valid_bridge_payload": true,
  "source_check": {
    "required": true,
    "scope": "main_method",
    "method": "trusted Java parser/compiler analysis and trusted instrumentation or restricted verified declaration pattern",
    "source_variable": "calculatedHealth",
    "target_variable": "health",
    "require_target_initializer_from_source": true,
    "require_original_unchanged": true,
    "require_reported_values_from_named_variables": true,
    "reject_comment_or_string_matches": true,
    "implementation_note": "Output equality is not proof of casting or declared types. Do not award full concept credit until trusted verification is implemented."
  },
  "required_missions": [
    {
      "id": "double_to_int",
      "source_type": "double",
      "target_type": "int",
      "original": 60.5,
      "expected": 60,
      "explicit_cast": true
    },
    {
      "id": "truncation_not_rounding",
      "source_type": "double",
      "target_type": "int",
      "original": 60.9,
      "expected": 60,
      "explicit_cast": true
    },
    {
      "id": "double_to_float",
      "source_type": "double",
      "target_type": "float",
      "original": 45.5,
      "expected": 45.5,
      "explicit_cast": true
    },
    {
      "id": "int_to_double",
      "source_type": "int",
      "target_type": "double",
      "original": 75,
      "expected": 75.0,
      "explicit_cast": false
    }
  ],
  "numeric_tolerance": 1e-06,
  "count_scope": "current_activity_attempt",
  "mission_credit": "one distinct mission per verified successful execution; retain credit across runs",
  "require_all_missions": true,
  "checkpoint_policy": "none",
  "completion": {
    "preserve_once_completed": true,
    "allow_experimentation_after_completion": true
  },
  "score": 100
}
```

### is_active

Live:
```json
false
```

Workbook:
```json
true
```

