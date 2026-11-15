#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <tree_sitter/parser.h>

enum TokenType {
    AUTOMATIC_SEMICOLON,
    TRY_ELSE_CONTINUATION,
    BLOCK_COMMENT,
    SIGNATURE_BODY_CONTINUATION,
};

static bool is_identifier_character(int32_t character) {
    return
        (character >= 'A' && character <= 'Z') ||
        (character >= 'a' && character <= 'z') ||
        (character >= '0' && character <= '9') ||
        character == '_';
}

static bool next_token_is_else(TSLexer* lexer) {
    const char keyword[] = "else";
    for (const char* character = keyword; *character != '\0'; character += 1) {
        if (lexer->lookahead != *character) return false;
        lexer->advance(lexer, false);
    }
    return !is_identifier_character(lexer->lookahead);
}

static void skip_block_comment_body(TSLexer* lexer) {
    unsigned depth = 1;

    while (lexer->lookahead != 0) {
        if (lexer->lookahead == '/') {
            lexer->advance(lexer, false);
            if (lexer->lookahead == '*') {
                lexer->advance(lexer, false);
                depth += 1;
            }
            continue;
        }

        if (lexer->lookahead == '*') {
            lexer->advance(lexer, false);
            if (lexer->lookahead == '/') {
                lexer->advance(lexer, false);
                depth -= 1;
                if (depth == 0) return;
            }
            continue;
        }

        lexer->advance(lexer, false);
    }
}

static bool scan_block_comment(TSLexer* lexer) {
    skip_block_comment_body(lexer);
    lexer->mark_end(lexer);
    lexer->result_symbol = BLOCK_COMMENT;
    return true;
}

// Look through extras without moving the marked end of the newline token.
// A brace after a signature belongs to the function, even after a comment.
static bool signature_body_follows(TSLexer* lexer) {
    while (true) {
        while (
            lexer->lookahead == ' ' || lexer->lookahead == '\t' ||
            lexer->lookahead == '\r' || lexer->lookahead == '\n'
        ) {
            lexer->advance(lexer, false);
        }

        if (lexer->lookahead == '/') {
            lexer->advance(lexer, false);
            if (lexer->lookahead == '*') {
                lexer->advance(lexer, false);
                skip_block_comment_body(lexer);
                continue;
            }
            if (lexer->lookahead != '/') return false;
        } else if (lexer->lookahead != '#') {
            return lexer->lookahead == '{';
        }

        while (lexer->lookahead != '\n' && !lexer->eof(lexer)) {
            lexer->advance(lexer, false);
        }
    }
}

void* tree_sitter_silex_external_scanner_create(void) {
    return NULL;
}

void tree_sitter_silex_external_scanner_destroy(void* payload) {
    (void)payload;
}

unsigned tree_sitter_silex_external_scanner_serialize(void* payload, char* buffer) {
    (void)payload;
    (void)buffer;
    return 0;
}

void tree_sitter_silex_external_scanner_deserialize(
    void* payload,
    const char* buffer,
    unsigned length
) {
    (void)payload;
    (void)buffer;
    (void)length;
}

bool tree_sitter_silex_external_scanner_scan(
    void* payload,
    TSLexer* lexer,
    const bool* valid_symbols
) {
    (void)payload;
    const bool signature_continuation = valid_symbols[SIGNATURE_BODY_CONTINUATION];
    const bool automatic_semicolon = valid_symbols[AUTOMATIC_SEMICOLON];
    const bool only_block_comment =
        valid_symbols[BLOCK_COMMENT] &&
        !automatic_semicolon && !signature_continuation &&
        !valid_symbols[TRY_ELSE_CONTINUATION];
    if (valid_symbols[BLOCK_COMMENT]) {
        while (
            lexer->lookahead == ' ' || lexer->lookahead == '\t' ||
            lexer->lookahead == '\r' ||
            (only_block_comment && lexer->lookahead == '\n')
        ) {
            lexer->advance(lexer, true);
        }
        if (lexer->lookahead == '/') {
            lexer->advance(lexer, false);
            if (lexer->lookahead != '*') return false;
            lexer->advance(lexer, false);
            return scan_block_comment(lexer);
        }
        if (only_block_comment) return false;
    }
    if (
        !automatic_semicolon && !signature_continuation &&
        !valid_symbols[TRY_ELSE_CONTINUATION]
    ) return false;

    lexer->mark_end(lexer);
    while (lexer->lookahead == ' ' || lexer->lookahead == '\t' || lexer->lookahead == '\r') {
        lexer->advance(lexer, true);
    }

    if (lexer->lookahead == '\n') {
        do {
            lexer->advance(lexer, true);
        } while (
            lexer->lookahead == ' ' || lexer->lookahead == '\t' ||
            lexer->lookahead == '\r' || lexer->lookahead == '\n'
        );
        lexer->mark_end(lexer);
        if (
            valid_symbols[TRY_ELSE_CONTINUATION] &&
            lexer->lookahead == 'e' &&
            next_token_is_else(lexer)
        ) {
            lexer->result_symbol = TRY_ELSE_CONTINUATION;
            return true;
        }
        if (lexer->lookahead == '.') {
            lexer->advance(lexer, false);
            if (lexer->lookahead == '.') return false;
        } else if (signature_continuation && signature_body_follows(lexer)) {
            lexer->result_symbol = SIGNATURE_BODY_CONTINUATION;
            return true;
        }
        if (!automatic_semicolon) return false;
        lexer->result_symbol = AUTOMATIC_SEMICOLON;
        return true;
    }

    if (
        automatic_semicolon &&
        (lexer->lookahead == '}' || lexer->eof(lexer))
    ) {
        lexer->result_symbol = AUTOMATIC_SEMICOLON;
        return true;
    }

    return false;
}
