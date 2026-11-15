const PREC = {
  coalesce: 0,
  logicalOr: 1,
  logicalAnd: 2,
  equality: 3,
  comparison: 4,
  bitXor: 5,
  bitAnd: 6,
  shift: 7,
  additive: 8,
  multiplicative: 9,
  unary: 10,
  conversion: 11,
  member: 12,
};

module.exports = grammar({
  name: "silex",

  extras: ($) => [/\s/, $.line_comment, $.block_comment],
  word: ($) => $.identifier,
  inline: ($) => [$._contextual_member_name, $._contextual_variant_name],
  externals: ($) => [
    $._automatic_semicolon,
    $._try_else_continuation,
    $.block_comment,
    $._signature_body_continuation,
  ],
  conflicts: ($) => [
    [$.array_type, $.type],
    [$.array_type, $.view_type, $.type],
    [$.optional_type, $.type],
    [$.generic_type, $.expression],
    [$.generic_type, $.named_type],
    [$.generic_type, $._cascade_assignment_value],
    [$.generic_type_segment, $.qualified_generic_type],
  ],

  rules: {
    source_file: ($) =>
      repeat(
        choice(
          $.use_declaration,
          $.catalog_contribution,
          $.enum_definition,
          $.protocol_definition,
          $.extension_definition,
          $.structure_definition,
          $.function_definition,
          $.test_definition,
          $.foreign_function_declaration,
          $.native_function_declaration,
          $.native_resource_declaration,
          $.public_declaration,
          $.package_declaration,
          $.module_declaration,
          $.local_declaration,
        ),
      ),

    foreign_function_declaration: ($) =>
      seq(
        "let",
        field("name", $.identifier),
        "=",
        field("interop", "C"),
        ".",
        field("function", "function"),
        field("signature", $.type_argument_list),
        field("arguments", seq("(", optional($._invocation_arguments), ")")),
        choice(";", $._automatic_semicolon),
      ),

    use_declaration: ($) =>
      seq(
        optional(field("visibility", "public")),
        "use",
        choice(
          prec(1, seq(
            field("declaration", choice($.qualified_name, $.identifier)),
            optional(seq("as", field("alias", $.identifier))),
          )),
          seq(
            field("type", $.type),
            "as",
            field("alias", $.identifier),
          ),
        ),
        choice(";", $._automatic_semicolon),
      ),

    catalog_contribution: ($) =>
      seq(
        "contribute",
        field("catalog", choice($.qualified_name, $.identifier)),
        "{",
        repeat1($.catalog_reexport),
        "}",
      ),

    catalog_reexport: ($) =>
      seq(
        "public",
        "use",
        field("declaration", choice($.qualified_name, $.identifier)),
        optional(seq("as", field("alias", $.identifier))),
        choice(";", $._automatic_semicolon),
      ),

    public_declaration: ($) =>
      seq(
        "public",
        choice(
          $.enum_definition,
          $.protocol_definition,
          $.structure_definition,
          $.function_definition,
          $.native_function_declaration,
          $.native_resource_declaration,
        ),
      ),

    package_declaration: ($) =>
      seq(
        "package",
        choice(
          $.enum_definition,
          $.protocol_definition,
          $.structure_definition,
          $.function_definition,
          $.native_function_declaration,
          $.native_resource_declaration,
        ),
      ),

    module_declaration: ($) =>
      seq(
        "module",
        choice(
          $.enum_definition,
          $.protocol_definition,
          $.structure_definition,
          $.function_definition,
          $.native_function_declaration,
          $.native_resource_declaration,
        ),
      ),

    local_declaration: ($) =>
      seq(
        "local",
        choice(
          $.enum_definition,
          $.protocol_definition,
          $.structure_definition,
          $.function_definition,
          $.native_function_declaration,
          $.native_resource_declaration,
        ),
      ),

    protocol_definition: ($) =>
      seq(
        "protocol",
        field("name", $.identifier),
        "{",
        repeat(choice($.protocol_method_requirement, $.protocol_property_requirement)),
        "}",
      ),

    protocol_method_requirement: ($) =>
      seq(
        optional(field("visibility", choice("private", "package", "module", "local", "protected", "public"))),
        "func",
        field("name", $.identifier),
        $.parameter_list,
        optional(field("return_type", choice($.void_type, $.borrowed_return_type, $.type))),
        choice($._signature_body, ";", $._automatic_semicolon),
      ),

    protocol_property_requirement: ($) =>
      seq(
        optional(field("visibility", choice("private", "package", "module", "local", "protected", "public"))),
        field("name", $.identifier),
        ":",
        field("type", $.type),
        "{",
        field("getter", "get"),
        optional(field("setter", "set")),
        "}",
      ),

    extension_definition: ($) =>
      seq(
        "extend",
        field("target", $.named_type),
        optional(
          seq(
            ":",
            field("conformance", $.named_type),
            repeat(seq(",", field("conformance", $.named_type))),
          ),
        ),
        "{",
        repeat(
          seq(
            optional(field("visibility", choice("private", "package", "module", "local", "protected", "public"))),
            optional(field("static", "static")),
            $.function_definition,
          ),
        ),
        "}",
      ),

    enum_definition: ($) =>
      seq(
        "enum",
        field("name", $.identifier),
        optional(field("type_parameters", $.type_parameter_list)),
        optional(seq(":", field("raw_type", $.raw_enum_type))),
        "{",
        repeat1($.enum_variant),
        "}",
      ),

    raw_enum_type: (_) => choice("int", "str"),

    enum_variant: ($) =>
      seq(
        field("name", $._contextual_variant_name),
        optional(
          field(
            "associated_types",
            seq("(", $.type, repeat(seq(",", $.type)), ")"),
          ),
        ),
        optional(seq("=", field("raw_value", choice($.signed_integer_literal, $.string_literal)))),
        choice(";", $._automatic_semicolon),
      ),

    signed_integer_literal: ($) => seq(optional("-"), $.integer_literal),

    qualified_name: ($) =>
      seq($.identifier, repeat1(seq(".", $.identifier))),

    structure_definition: ($) =>
      seq(
        choice(
          seq(optional(field("structure_modifier", "static")), "struct"),
          seq(optional(field("class_modifier", choice("static", "intrinsic", "nocopy"))), "class"),
        ),
        field("name", $.identifier),
        optional(field("type_parameters", $.type_parameter_list)),
        optional(
          seq(
            ":",
            field(
              "supertypes",
              seq($.named_type, repeat(seq(",", $.named_type))),
            ),
          ),
        ),
        "{",
        repeat(
          choice(
            seq(
              optional(field("visibility", choice("private", "package", "module", "local", "protected", "public"))),
              $.structure_definition,
            ),
            seq(
              optional(field("visibility", choice("private", "package", "module", "local", "protected", "public"))),
              optional(field("static", "static")),
              $.structure_field,
            ),
            seq(optional(field("visibility", choice("private", "package", "module", "local", "protected", "public"))), $.constructor_definition),
            $.drop_definition,
            seq(
              optional(field("override", "override")),
              optional(field("visibility", choice("private", "package", "module", "local", "protected", "public"))),
              optional(field("static", "static")),
              $.function_definition,
            ),
          ),
        ),
        "}",
      ),

    structure_field: ($) =>
      seq(
        field("mutability", choice("let", "var")),
        field("name", $.identifier),
        ":",
        field("type", $.type),
        optional(seq("=", field("default", $.expression))),
        choice(
          choice(";", $._automatic_semicolon),
          field("accessors", $.property_accessor_block),
        ),
      ),

    property_accessor_block: ($) =>
      seq("{", repeat1(choice($.property_getter, $.property_setter)), "}"),

    property_getter: ($) =>
      seq(field("kind", "get"), field("body", $.block)),

    property_setter: ($) =>
      seq(
        field("kind", "set"),
        "(",
        field("name", $.identifier),
        ")",
        field("body", $.block),
      ),

    constructor_definition: ($) =>
      seq(
        "init",
        $.parameter_list,
        optional(seq(":", field("super", "super"), field("arguments", $.argument_list))),
        field("body", $.block),
      ),

    drop_definition: ($) => seq("drop", field("body", $.block)),

    function_definition: ($) =>
      seq(
        "func",
        field("name", choice($._contextual_member_name, $.operator_function_name)),
        optional(field("type_parameters", $.type_parameter_list)),
        $.parameter_list,
        optional(field("return_type", choice($.void_type, $.borrowed_return_type, $.type))),
        choice($._signature_body, ";", $._automatic_semicolon),
      ),

    _signature_body: ($) => seq(optional($._signature_body_continuation), field("body", $.block)),

    operator_function_name: (_) =>
      seq("operator", field("symbol", choice("+", "-", "*", "/"))),

    test_definition: ($) =>
      seq(
        "test",
        optional(field("name", $.string_literal)),
        "{",
        repeat(choice($.function_definition, $.statement)),
        "}",
      ),

    native_function_declaration: ($) =>
      seq(
        field("native", alias("native", $.identifier)),
        "func",
        field("name", $.identifier),
        optional(field("type_parameters", $.type_parameter_list)),
        $.parameter_list,
        field("return_type", choice($.void_type, $.borrowed_return_type, $.type)),
        choice(";", $._automatic_semicolon),
      ),

    native_resource_declaration: ($) =>
      seq(
        field("native", alias("native", $.identifier)),
        field("resource", alias("resource", $.identifier)),
        field("name", $.identifier),
        "{",
        "drop",
        field("destructor", $.identifier),
        choice(";", $._automatic_semicolon),
        "}",
      ),

    void_type: (_) => "void",
    builtin_type: (_) =>
      choice(
        "int",
        "int8",
        "int16",
        "int32",
        "int64",
        "uint",
        "uint8",
        "uint16",
        "uint32",
        "uint64",
        "float",
        "float32",
        "float64",
        "bool",
        "str",
      ),
    type_parameter_list: ($) =>
      seq(
        "<",
        $.type_parameter,
        repeat(seq(",", $.type_parameter)),
        ">",
      ),
    type_parameter: ($) =>
      seq(
        field("name", $.identifier),
        optional(seq(":", field("constraint", $.named_type))),
      ),
    type_argument_list: ($) =>
      seq(
        "<",
        choice($.type, $.void_type),
        repeat(seq(",", choice($.type, $.void_type))),
        ">",
      ),
    generic_type: ($) =>
      prec.dynamic(
        1,
        seq(
          field("name", alias(choice($.identifier, $.qualified_name), $.type_identifier)),
          field("arguments", $.type_argument_list),
        ),
      ),
    generic_type_segment: ($) =>
      seq(
        field("name", alias($.identifier, $.type_identifier)),
        field("arguments", $.type_argument_list),
      ),
    qualified_generic_type: ($) =>
      prec.left(
        PREC.member + 2,
        seq(
          field("owner", $.generic_type),
          repeat1(
            seq(
              ".",
              field("member", choice(alias($.identifier, $.type_identifier), $.generic_type_segment)),
            ),
          ),
        ),
      ),
    _expression_generic_type: ($) =>
      prec(
        PREC.member + 1,
        seq(
          field("name", alias(choice($.identifier, $.qualified_name), $.type_identifier)),
          field("arguments", alias($._expression_type_argument_list, $.type_argument_list)),
        ),
      ),
    _expression_generic_type_segment: ($) =>
      prec(
        PREC.member + 1,
        seq(
          field("name", alias($.identifier, $.type_identifier)),
          field("arguments", alias($._expression_type_argument_list, $.type_argument_list)),
        ),
      ),
    _expression_qualified_generic_type: ($) =>
      prec.left(
        PREC.member + 3,
        seq(
          field("owner", alias($._expression_generic_type, $.generic_type)),
          repeat1(
            seq(
              ".",
              field(
                "member",
                choice(
                  alias($.identifier, $.type_identifier),
                  alias($._expression_generic_type_segment, $.generic_type_segment),
                ),
              ),
            ),
          ),
        ),
      ),
    _expression_type_argument_list: ($) =>
      seq(
        token.immediate("<"),
        choice($.type, $.void_type),
        repeat(seq(",", choice($.type, $.void_type))),
        ">",
      ),
    named_type: ($) =>
      choice(
        alias(choice($.identifier, $.qualified_name), $.type_identifier),
        $.generic_type,
        $.qualified_generic_type,
      ),
    function_type: ($) =>
      seq(
        "func",
        "(",
        optional(seq($.function_type_parameter, repeat(seq(",", $.function_type_parameter)))),
        ")",
        optional(choice($.void_type, $.type)),
      ),
    function_type_parameter: ($) =>
      seq(
        optional(choice(field("read_reference", "@"), field("mutable_reference", "&"))),
        field("type", $.type),
      ),
    borrowed_return_type: ($) =>
      seq(
        field("mode", choice("@", "&")),
        optional(seq(field("provenance", choice($.identifier, $.self_expression)), ":")),
        field("target", $.type),
      ),
    reference_type: ($) =>
      seq(field("mode", choice("@", "&")), field("target", $.type)),
    grouped_type: ($) => seq("(", field("type", $.type), ")"),
    tuple_type: ($) =>
      seq(
        "(",
        choice(
          seq($.named_tuple_type_element, ",", $.named_tuple_type_element, repeat(seq(",", $.named_tuple_type_element))),
          seq($._tuple_type_element, ",", $._tuple_type_element, repeat(seq(",", $._tuple_type_element))),
        ),
        ")",
      ),
    _tuple_type_element: ($) =>
      seq(
        optional(field("access", choice("@", "&"))),
        field("element", $.type),
      ),
    named_tuple_type_element: ($) =>
      seq(
        field("name", $.identifier),
        ":",
        optional(field("access", choice("@", "&"))),
        field("type", $.type),
      ),
    optional_type: ($) =>
      prec.left(
        seq(
          field(
            "contained",
            choice($.builtin_type, $.named_type, $.function_type, $.grouped_type, $.array_type, $.view_type, $.optional_type),
          ),
          "?",
        ),
      ),
    array_type: ($) =>
      prec.left(
        seq(
          field("element", choice($.builtin_type, $.named_type, $.function_type, $.grouped_type, $.optional_type)),
          repeat1(choice(seq("[", "]"), seq("[", field("length", $.integer_literal), "]"))),
        ),
      ),
    view_type: ($) =>
      prec.left(
        seq(
          field("element", choice($.builtin_type, $.named_type, $.function_type, $.grouped_type)),
          "[",
          "..",
          "]",
        ),
      ),
    type: ($) => choice($.optional_type, $.array_type, $.view_type, $.tuple_type, $.grouped_type, $.function_type, $.builtin_type, $.named_type),
    parameter_list: ($) =>
      seq("(", optional(seq($.parameter, repeat(seq(",", $.parameter)))), ")"),

    argument_list: ($) =>
      seq("(", optional(seq($.expression, repeat(seq(",", $.expression)))), ")"),

    parameter: ($) =>
      seq(
        field("name", $.identifier),
        ":",
        optional(choice(field("read_reference", "@"), field("mutable_reference", "&"))),
        field("type", $.type),
        optional(seq("=", field("default", $.expression))),
      ),

    block: ($) => seq("{", repeat($.statement), "}"),

    statement: ($) =>
      choice(
        seq(
          choice(
            $.variable_declaration,
            $.assignment_statement,
            $.update_statement,
            $.print_statement,
            $.assert_statement,
            $.panic_statement,
            $.return_statement,
            $.yield_statement,
            $.break_statement,
            $.continue_statement,
            $.expression_statement,
          ),
          choice(";", $._automatic_semicolon),
        ),
        $.if_statement,
        $.while_statement,
        $.mutex_statement,
        $.anonymous_scope,
        $.for_statement,
        $.match_expression,
      ),

    variable_declaration: ($) =>
      seq(
        field("mutability", choice("let", "var")),
        choice(
          seq(
            field("name", $.identifier),
            choice(
              seq($.type_annotation, optional(seq("=", field("initializer", $.expression)))),
              seq("=", field("initializer", $.expression)),
            ),
          ),
          seq(field("bindings", $.tuple_binding_pattern), "=", field("initializer", $.expression)),
        ),
      ),

    tuple_binding_pattern: ($) =>
      seq("(", field("binding", $.identifier), ",", field("binding", $.identifier), repeat(seq(",", field("binding", $.identifier))), ")"),

    type_annotation: ($) => seq(":", field("type", choice($.reference_type, $.type))),

    assignment_statement: ($) =>
      seq(
        field("left", choice($.identifier, $.member_expression, $.safe_member_expression, $.index_expression)),
        field("operator", choice("=", "+=", "-=", "*=", "/=", "%=")),
        field("right", $.expression),
      ),

    update_statement: ($) =>
      seq(
        field("argument", choice($.identifier, $.member_expression, $.safe_member_expression, $.index_expression)),
        field("operator", choice("++", "--")),
      ),

    print_statement: ($) =>
      seq(
        field("function", alias("print", $.identifier)),
        "(",
        field("argument", $.expression),
        repeat(seq(",", field("argument", $.expression))),
        ")",
      ),

    assert_statement: ($) =>
      seq(
        field("function", alias("assert", $.identifier)),
        "(",
        field("condition", $.expression),
        optional(seq(",", field("message", $.expression))),
        ")",
      ),

    panic_statement: ($) =>
      seq(
        field("function", alias("panic", $.identifier)),
        "(",
        field("message", $.expression),
        ")",
      ),

    return_statement: ($) => seq("return", optional(field("value", $.expression))),

    yield_statement: ($) => seq("yield", field("value", $.expression)),

    expression_statement: ($) =>
      choice(
        $.try_expression,
        $.invocation_expression,
        $.super_method_expression,
        $.safe_member_expression,
        $.cascade_expression,
      ),

    if_statement: ($) =>
      seq(
        "if",
        field("condition", $._condition_header),
        field("body", $.block),
        repeat(field("branch", $.alternative_branch)),
        optional(seq("else", field("alternative", $.block))),
      ),

    alternative_branch: ($) =>
      choice(
        seq(
          "elif",
          field("condition", $._condition_header),
          field("body", $.block),
        ),
        seq(
          "else",
          "if",
          field("condition", $._condition_header),
          field("body", $.block),
        ),
      ),

    while_statement: ($) =>
      seq(
        "while",
        field("condition", $._condition_header),
        field("body", $.block),
      ),

    mutex_statement: ($) => seq("mutex", field("body", $.block)),

    anonymous_scope: ($) => field("body", $.block),

    _condition_header: ($) =>
      choice($.expression, $.conditional_binding, seq("(", $.conditional_binding, ")")),

    conditional_binding: ($) =>
      seq(
        optional(field("mutability", choice("let", "var"))),
        field("name", $.identifier),
        "=",
        field("source", $.expression),
      ),

    for_statement: ($) =>
      seq(
        "for",
        choice($._for_binding, seq("(", $._for_binding, ")")),
        field("body", $.block),
      ),

    _for_binding: ($) =>
      choice(
        seq(
          field("index", $.identifier),
          ",",
          optional(field("mutability", choice("let", "var"))),
          field("name", $.identifier),
          "in",
          field("iterable", $.expression),
        ),
        seq(
          optional(field("mutability", choice("let", "var"))),
          field("name", $.identifier),
          "in",
          field("iterable", choice($.integer_range, $.expression)),
        ),
        seq(
          field("bindings", $.tuple_binding_pattern),
          "in",
          field("iterable", $.expression),
        ),
      ),

    integer_range: ($) =>
      choice(
        seq(
          field("start", $.expression),
          field("operator", "..."),
          field("end", $.expression),
        ),
        seq(
          "range",
          "(",
          field("start", $.expression),
          ",",
          field("end", $.expression),
          ")",
        ),
      ),

    break_statement: (_) => "break",

    continue_statement: (_) => "continue",

    expression: ($) =>
      choice(
        $.binary_expression,
        $.try_expression,
        $.copy_expression,
        $.move_expression,
        $.read_reference_expression,
        $.unary_expression,
        $.forced_optional_expression,
        $.mutable_reference_expression,
        $.conversion_expression,
        $.lambda_expression,
        $.match_expression,
        $.invocation_expression,
        $.super_method_expression,
        $.cascade_expression,
        $.sequence_literal,
        $.tuple_expression,
        $.member_expression,
        $.safe_member_expression,
        $.index_expression,
        $.slice_expression,
        $.parenthesized_expression,
        $.string_literal,
        $.float_literal,
        $.integer_literal,
        $.boolean_literal,
        $.null_literal,
        $.self_expression,
        $.identifier,
      ),

    match_expression: ($) =>
      choice(
        seq(
          "match",
          field("subject", $.expression),
          "{",
          repeat1($.match_branch),
          "}",
        ),
        seq(
          "match",
          "{",
          repeat1($.condition_match_branch),
          "}",
        ),
      ),

    condition_match_branch: ($) =>
      seq(
        choice(field("condition", $.expression), field("default", "else")),
        "=>",
        field(
          "body",
          choice(
            seq($.block, optional(choice(";", $._automatic_semicolon))),
            seq($.expression, choice(";", $._automatic_semicolon)),
          ),
        ),
      ),

    match_branch: ($) =>
      seq(
        choice(
          seq(
            field("variant", $._contextual_variant_name),
            optional(field("bindings", $.match_binding_list)),
          ),
          field("literal", $.match_literal_pattern),
          field("default", "else"),
        ),
        optional(field("guard", seq("if", $.expression))),
        "=>",
        field(
          "body",
          choice(
            seq($.block, optional(choice(";", $._automatic_semicolon))),
            seq($.expression, choice(";", $._automatic_semicolon)),
          ),
        ),
      ),

    match_literal_pattern: ($) =>
      choice(
        $.integer_literal,
        seq("-", $.integer_literal),
        $.boolean_literal,
        $.string_literal,
      ),

    match_binding_list: ($) =>
      seq("(", $.match_binding, repeat(seq(",", $.match_binding)), ")"),

    match_binding: ($) =>
      choice(
        $.ignored_match_binding,
        seq(
          optional(field("mutability", choice("let", "var"))),
          field("name", $.identifier),
        ),
      ),

    ignored_match_binding: (_) => "_",

    lambda_expression: ($) =>
      seq(
        "func",
        $.parameter_list,
        optional(field("return_type", choice($.void_type, $.type))),
        field("body", $.block),
      ),

    super_method_expression: ($) =>
      seq(
        field("super", "super"),
        ".",
        field("method", $._contextual_member_name),
        field("arguments", $.argument_list),
      ),

    cascade_expression: ($) =>
      prec.left(
        PREC.member,
        seq(
          field("receiver", $._cascade_receiver),
          choice(
            repeat1($.cascade_operation),
            seq(
              repeat($.cascade_operation),
              alias($.cascade_method_operation, $.cascade_operation),
              repeat1($.cascade_terminal_operation),
            ),
          ),
        ),
      ),

    _cascade_receiver: ($) =>
      choice(
        $.identifier,
        $.self_expression,
        $.invocation_expression,
        $.member_expression,
        $.safe_member_expression,
        $.index_expression,
        $.slice_expression,
        $.sequence_literal,
        $.string_literal,
        $.float_literal,
        $.integer_literal,
        $.boolean_literal,
        $.parenthesized_expression,
        $.lambda_expression,
      ),

    cascade_operation: ($) =>
      seq(
        field("operator", ".."),
        choice($.cascade_method_call, $.cascade_field_assignment),
      ),

    cascade_method_operation: ($) =>
      seq(field("operator", ".."), $.cascade_method_call),

    cascade_terminal_operation: ($) =>
      choice(
        seq(".", field("field", $._contextual_member_name)),
        seq(
          ".",
          field("method", $._contextual_member_name),
          "(",
          optional($._invocation_arguments),
          ")",
        ),
      ),

    cascade_method_call: ($) =>
      seq(
        field("method", $._contextual_member_name),
        "(",
        optional($._invocation_arguments),
        ")",
      ),

    cascade_field_assignment: ($) =>
      seq(
        field("field", $._contextual_member_name),
        "=",
        field("value", $._cascade_assignment_value),
      ),

    _cascade_assignment_value: ($) =>
      choice(
        alias($.cascade_binary_expression, $.binary_expression),
        alias($.cascade_unary_expression, $.unary_expression),
        alias($.cascade_mutable_reference_expression, $.mutable_reference_expression),
        alias($.cascade_conversion_expression, $.conversion_expression),
        $.invocation_expression,
        $.sequence_literal,
        $.member_expression,
        $.index_expression,
        $.slice_expression,
        $.parenthesized_expression,
        $.string_literal,
        $.float_literal,
        $.integer_literal,
        $.boolean_literal,
        $.self_expression,
        $.identifier,
      ),

    cascade_binary_expression: ($) =>
      choice(
        prec.left(
          PREC.logicalOr,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", "||"),
            field("right", $._cascade_assignment_value),
          ),
        ),
        prec.left(
          PREC.logicalAnd,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", "&&"),
            field("right", $._cascade_assignment_value),
          ),
        ),
        prec.left(
          PREC.equality,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", choice("==", "!=")),
            field("right", $._cascade_assignment_value),
          ),
        ),
        prec.left(
          PREC.comparison,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", choice("<", "<=", ">", ">=")),
            field("right", $._cascade_assignment_value),
          ),
        ),
        prec.left(
          PREC.bitXor,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", "^"),
            field("right", $._cascade_assignment_value),
          ),
        ),
        prec.left(
          PREC.bitAnd,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", "&"),
            field("right", $._cascade_assignment_value),
          ),
        ),
        prec.left(
          PREC.shift,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", choice("<<", ">>")),
            field("right", $._cascade_assignment_value),
          ),
        ),
        prec.left(
          PREC.additive,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", choice("+", "-")),
            field("right", $._cascade_assignment_value),
          ),
        ),
        prec.left(
          PREC.multiplicative,
          seq(
            field("left", $._cascade_assignment_value),
            field("operator", choice("*", "/", "%")),
            field("right", $._cascade_assignment_value),
          ),
        ),
      ),

    cascade_unary_expression: ($) =>
      prec(
        PREC.unary,
        seq(
          field("operator", choice("!", "-")),
          field("operand", $._cascade_assignment_value),
        ),
      ),

    cascade_mutable_reference_expression: ($) =>
      prec(
        PREC.unary,
        seq(field("operator", "&"), field("operand", $._cascade_assignment_value)),
      ),

    cascade_conversion_expression: ($) =>
      prec.left(
        PREC.conversion,
        seq(field("value", $._cascade_assignment_value), "as", field("type", $.type)),
      ),

    sequence_literal: ($) =>
      seq("[", optional(seq($.expression, repeat(seq(",", $.expression)), optional(","))), "]"),

    field_initializer: ($) =>
      prec.dynamic(2, seq(field("name", $.identifier), ":", field("value", $.expression))),

    member_expression: ($) =>
      choice(
        prec(
          PREC.member + 2,
          seq(
            field("object", alias($._expression_qualified_generic_type, $.qualified_generic_type)),
            ".",
            field("field", $._contextual_member_name),
          ),
        ),
        prec(
          PREC.member + 1,
          seq(
            field("object", alias($._expression_generic_type, $.generic_type)),
            ".",
            field("field", $._contextual_member_name),
          ),
        ),
        prec.left(
          PREC.member,
          seq(
            field(
              "object",
              choice(
                $.identifier,
                $.generic_type,
                $.self_expression,
                $.invocation_expression,
                $.member_expression,
                $.safe_member_expression,
                $.index_expression,
                $.slice_expression,
                $.sequence_literal,
                $.string_literal,
                $.float_literal,
                $.integer_literal,
                $.boolean_literal,
                $.parenthesized_expression,
              ),
            ),
            ".",
            field("field", $._contextual_member_name),
          ),
        ),
      ),

    safe_member_expression: ($) =>
      prec.left(
        PREC.member,
        seq(
          field(
            "object",
            choice(
              $.identifier,
              $.self_expression,
              $.invocation_expression,
              $.member_expression,
              $.safe_member_expression,
              $.index_expression,
              $.slice_expression,
              $.sequence_literal,
              $.string_literal,
              $.float_literal,
              $.integer_literal,
              $.boolean_literal,
              $.null_literal,
              $.parenthesized_expression,
            ),
          ),
          "?.",
          field("field", $._contextual_member_name),
        ),
      ),

    invocation_expression: ($) =>
      choice(
        prec(
          PREC.member + 2,
          seq(
            field("target", alias($._expression_qualified_generic_type, $.qualified_generic_type)),
            "(",
            optional($._invocation_arguments),
            ")",
          ),
        ),
        prec(
          PREC.member + 1,
          seq(
            field("target", alias($._expression_generic_type, $.generic_type)),
            "(",
            optional($._invocation_arguments),
            ")",
          ),
        ),
        seq(
          field(
            "target",
            choice(
              $.identifier,
              $.qualified_name,
              $.generic_type,
              $.parenthesized_expression,
              $.lambda_expression,
              $.member_expression,
              $.safe_member_expression,
              $.index_expression,
            ),
          ),
          "(",
          optional($._invocation_arguments),
          ")",
        ),
      ),

    _invocation_arguments: ($) =>
      seq(
        choice($.expression, $.field_initializer),
        repeat(seq(",", choice($.expression, $.field_initializer))),
        optional(","),
      ),

    index_expression: ($) =>
      prec.left(
        PREC.member,
        seq(
          field(
            "object",
            choice(
              $.identifier,
              $.self_expression,
              $.invocation_expression,
              $.member_expression,
              $.index_expression,
              $.slice_expression,
              $.sequence_literal,
              $.string_literal,
              $.float_literal,
              $.integer_literal,
              $.boolean_literal,
              $.parenthesized_expression,
            ),
          ),
          "[",
          field("index", $.expression),
          "]",
        ),
      ),

    slice_expression: ($) =>
      prec.left(
        PREC.member,
        seq(
          field(
            "object",
            choice(
              $.identifier,
              $.self_expression,
              $.invocation_expression,
              $.member_expression,
              $.index_expression,
              $.slice_expression,
              $.sequence_literal,
              $.string_literal,
              $.float_literal,
              $.integer_literal,
              $.boolean_literal,
              $.parenthesized_expression,
            ),
          ),
          "[",
          field("start", $.expression),
          ":",
          field("end", $.expression),
          "]",
        ),
      ),

    binary_expression: ($) =>
      choice(
        prec.right(
          PREC.coalesce,
          seq(
            field("left", $.expression),
            field("operator", "??"),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.logicalOr,
          seq(
            field("left", $.expression),
            field("operator", "||"),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.logicalAnd,
          seq(
            field("left", $.expression),
            field("operator", "&&"),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.equality,
          seq(
            field("left", $.expression),
            field("operator", choice("==", "!=")),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.comparison,
          seq(
            field("left", $.expression),
            field("operator", choice("<", "<=", ">", ">=")),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.bitXor,
          seq(
            field("left", $.expression),
            field("operator", "^"),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.bitAnd,
          seq(
            field("left", $.expression),
            field("operator", "&"),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.shift,
          seq(
            field("left", $.expression),
            field("operator", choice("<<", ">>")),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.additive,
          seq(
            field("left", $.expression),
            field("operator", choice("+", "-")),
            field("right", $.expression),
          ),
        ),
        prec.left(
          PREC.multiplicative,
          seq(
            field("left", $.expression),
            field("operator", choice("*", "/", "%")),
            field("right", $.expression),
          ),
        ),
      ),

    unary_expression: ($) =>
      prec(PREC.unary, seq(field("operator", choice("!", "-")), field("operand", $.expression))),

    forced_optional_expression: ($) =>
      prec.left(PREC.member, seq(field("operand", $.expression), "!")),

    try_expression: ($) =>
      prec.right(
        PREC.unary,
        seq(
          "try",
          field("operand", $.expression),
          optional(
            seq(
              optional($._try_else_continuation),
              "else",
              choice(
                field("alternative", $.block),
                seq(
                  field("binding", alias("error", $.identifier)),
                  choice(
                    field("alternative", $.block),
                    field("message", $.expression),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),

    copy_expression: ($) =>
      prec(PREC.unary, seq("copy", field("operand", $.expression))),

    move_expression: ($) =>
      prec(PREC.unary, seq("move", field("operand", $.expression))),

    read_reference_expression: ($) =>
      prec(PREC.unary, seq("@", field("operand", $.expression))),

    mutable_reference_expression: ($) =>
      prec(PREC.unary, seq(field("operator", "&"), field("operand", $.expression))),

    conversion_expression: ($) =>
      prec.left(
        PREC.conversion,
        seq(field("value", $.expression), "as", field("type", $.type)),
      ),

    parenthesized_expression: ($) => seq("(", $.expression, ")"),

    tuple_expression: ($) =>
      seq(
        "(",
        choice(
          seq($.named_tuple_element, ",", $.named_tuple_element, repeat(seq(",", $.named_tuple_element))),
          seq(field("element", $.expression), ",", field("element", $.expression), repeat(seq(",", field("element", $.expression)))),
        ),
        ")",
      ),

    named_tuple_element: ($) =>
      seq(field("name", $.identifier), ":", field("value", $.expression)),

    string_literal: ($) =>
      choice(
        seq(
          '"',
          repeat(
            choice(
              $.escape_sequence,
              $.escaped_dollar,
              $.string_interpolation,
              $._string_content,
              $._literal_dollar,
            ),
          ),
          '"',
        ),
        seq(
          '"',
          /\r?\n/,
          repeat(
            choice(
              $.escape_sequence,
              $.escaped_dollar,
              $.string_interpolation,
              $._block_string_content,
              $._literal_dollar,
            ),
          ),
          '"',
        ),
      ),

    string_interpolation: ($) => seq("$(", field("value", $.expression), ")"),

    escaped_dollar: (_) => token.immediate("$$"),

    _literal_dollar: (_) => token.immediate("$"),

    _string_content: (_) => token.immediate(/[^"\\$\n\r]+/),

    _block_string_content: (_) => token.immediate(/[^"\\$]+/),

    escape_sequence: (_) =>
      token(choice(/\\["\\nrt0]/, /\\u\{[0-9a-fA-F]{1,6}\}/)),
    integer_literal: (_) =>
      choice(
        /0[bB][01](?:_?[01])*/,
        /0[oO][0-7](?:_?[0-7])*/,
        /0[xX][0-9a-fA-F](?:_?[0-9a-fA-F])*/,
        /\d(?:_?\d)*/,
      ),
    float_literal: (_) =>
      choice(
        /\d(?:_?\d)*\.\d(?:_?\d)*(?:[eE][+-]?\d(?:_?\d)*)?/,
        /\d(?:_?\d)*[eE][+-]?\d(?:_?\d)*/,
      ),
    boolean_literal: (_) => choice("true", "false"),
    null_literal: (_) => "null",
    self_expression: (_) => "self",
    _contextual_member_name: ($) =>
      choice(
        $.identifier,
        alias("in", $.identifier),
        alias("match", $.identifier),
        alias("move", $.identifier),
        alias("int", $.identifier), alias("int8", $.identifier),
        alias("int16", $.identifier), alias("int32", $.identifier),
        alias("int64", $.identifier), alias("uint", $.identifier),
        alias("uint8", $.identifier), alias("uint16", $.identifier),
        alias("uint32", $.identifier), alias("uint64", $.identifier),
        alias("float", $.identifier), alias("float32", $.identifier),
        alias("float64", $.identifier), alias("bool", $.identifier),
        alias("str", $.identifier),
      ),
    _contextual_variant_name: ($) =>
      choice($.identifier, alias("in", $.identifier)),
    identifier: (_) => /[A-Za-z_][A-Za-z0-9_]*/,
    line_comment: (_) => token(seq(choice("//", "#"), /[^\n]*/)),
  },
});
