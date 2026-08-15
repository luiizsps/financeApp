use tauri_plugin_sql::{Migration, MigrationKind};

pub fn run() {
    let migrations = vec![
        Migration {
            version: 1,
            description: "create_taxas_pagamento_table",
            sql: "CREATE TABLE taxas_pagamento (
                forma_pagamento TEXT PRIMARY KEY CHECK(forma_pagamento IN ('credito', 'debito', 'pix', 'dinheiro')),
                taxa_percentual REAL NOT NULL DEFAULT 0 CHECK(taxa_percentual >= 0)
            );
            INSERT INTO taxas_pagamento (forma_pagamento, taxa_percentual) VALUES
                ('credito', 4.5),
                ('debito', 2.0),
                ('pix', 0.0),
                ('dinheiro', 0.0);",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "create_transacoes_table",
            sql: "CREATE TABLE transacoes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                operador TEXT NOT NULL CHECK(operador IN ('NEI', 'ZE')),
                categoria TEXT NOT NULL CHECK(categoria IN ('entrada', 'saida', 'poupanca')),
                descricao TEXT,
                valor_transferido REAL NOT NULL CHECK(valor_transferido > 0),
                forma_pagamento TEXT NOT NULL CHECK(forma_pagamento IN ('credito', 'debito', 'pix', 'dinheiro')),
                taxa_percentual REAL NOT NULL CHECK(taxa_percentual >= 0),
                valor_final REAL NOT NULL CHECK(valor_final > 0),
                data TEXT NOT NULL,
                criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
            );
            CREATE INDEX idx_transacoes_data ON transacoes(data);
            CREATE INDEX idx_transacoes_categoria ON transacoes(categoria);",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "add_bandeira_parcelas_and_restructure_taxas",
            sql: "
                ALTER TABLE transacoes ADD COLUMN bandeira TEXT CHECK(bandeira IN ('visa','mastercard','elo','amex','outra'));
                ALTER TABLE transacoes ADD COLUMN parcelas INTEGER CHECK(parcelas IS NULL OR (parcelas >= 1 AND parcelas <= 12));

                DROP TABLE taxas_pagamento;

                CREATE TABLE taxas_pagamento (
                    forma_pagamento TEXT NOT NULL CHECK(forma_pagamento IN ('credito','debito','pix','dinheiro')),
                    parcelas INTEGER NOT NULL DEFAULT 1,
                    grupo_bandeira TEXT NOT NULL DEFAULT 'geral' CHECK(grupo_bandeira IN ('geral','visa_master','elo_amex')),
                    taxa_percentual REAL NOT NULL DEFAULT 0 CHECK(taxa_percentual >= 0),
                    PRIMARY KEY (forma_pagamento, parcelas, grupo_bandeira)
                );

                INSERT INTO taxas_pagamento (forma_pagamento, parcelas, grupo_bandeira, taxa_percentual) VALUES
                ('pix', 1, 'geral', 0),
                ('dinheiro', 1, 'geral', 0),
                ('debito', 1, 'visa_master', 0.57),
                ('debito', 1, 'elo_amex', 1.98),
                ('credito', 1, 'visa_master', 3.05), ('credito', 1, 'elo_amex', 4.24),
                ('credito', 2, 'visa_master', 5.75), ('credito', 2, 'elo_amex', 6.94),
                ('credito', 3, 'visa_master', 6.55), ('credito', 3, 'elo_amex', 7.74),
                ('credito', 4, 'visa_master', 8.29), ('credito', 4, 'elo_amex', 9.48),
                ('credito', 5, 'visa_master', 8.55), ('credito', 5, 'elo_amex', 9.74),
                ('credito', 6, 'visa_master', 8.65), ('credito', 6, 'elo_amex', 9.84),
                ('credito', 7, 'visa_master', 9.95), ('credito', 7, 'elo_amex', 11.14),
                ('credito', 8, 'visa_master', 10.09), ('credito', 8, 'elo_amex', 11.28),
                ('credito', 9, 'visa_master', 10.79), ('credito', 9, 'elo_amex', 11.98),
                ('credito', 10, 'visa_master', 11.49), ('credito', 10, 'elo_amex', 12.68),
                ('credito', 11, 'visa_master', 12.19), ('credito', 11, 'elo_amex', 13.38),
                ('credito', 12, 'visa_master', 12.29), ('credito', 12, 'elo_amex', 13.48);
            ",
            kind: MigrationKind::Up,
        },
        Migration {
        version: 4,
        description: "update_visa_master_rates_and_extend_parcelas_limit",
        sql: "
            CREATE TABLE transacoes_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                operador TEXT NOT NULL CHECK(operador IN ('NEI', 'ZE')),
                categoria TEXT NOT NULL CHECK(categoria IN ('entrada', 'saida', 'poupanca')),
                descricao TEXT,
                valor_transferido REAL NOT NULL CHECK(valor_transferido > 0),
                forma_pagamento TEXT NOT NULL CHECK(forma_pagamento IN ('credito', 'debito', 'pix', 'dinheiro')),
                taxa_percentual REAL NOT NULL CHECK(taxa_percentual >= 0),
                valor_final REAL NOT NULL CHECK(valor_final > 0),
                data TEXT NOT NULL,
                criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                bandeira TEXT CHECK(bandeira IN ('visa','mastercard','elo','amex','outra')),
                parcelas INTEGER CHECK(parcelas IS NULL OR (parcelas >= 1 AND parcelas <= 21))
            );

            INSERT INTO transacoes_new (id, operador, categoria, descricao, valor_transferido, forma_pagamento, taxa_percentual, valor_final, data, criado_em, bandeira, parcelas)
            SELECT id, operador, categoria, descricao, valor_transferido, forma_pagamento, taxa_percentual, valor_final, data, criado_em, bandeira, parcelas FROM transacoes;

            DROP TABLE transacoes;
            ALTER TABLE transacoes_new RENAME TO transacoes;

            CREATE INDEX idx_transacoes_data ON transacoes(data);
            CREATE INDEX idx_transacoes_categoria ON transacoes(categoria);

            UPDATE taxas_pagamento SET taxa_percentual = 1.36 WHERE forma_pagamento = 'debito' AND parcelas = 1 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 3.14 WHERE forma_pagamento = 'credito' AND parcelas = 1 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 5.38 WHERE forma_pagamento = 'credito' AND parcelas = 2 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 6.11 WHERE forma_pagamento = 'credito' AND parcelas = 3 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 6.84 WHERE forma_pagamento = 'credito' AND parcelas = 4 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 7.56 WHERE forma_pagamento = 'credito' AND parcelas = 5 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 8.27 WHERE forma_pagamento = 'credito' AND parcelas = 6 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 8.98 WHERE forma_pagamento = 'credito' AND parcelas = 7 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 9.68 WHERE forma_pagamento = 'credito' AND parcelas = 8 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 10.37 WHERE forma_pagamento = 'credito' AND parcelas = 9 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 11.05 WHERE forma_pagamento = 'credito' AND parcelas = 10 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 11.73 WHERE forma_pagamento = 'credito' AND parcelas = 11 AND grupo_bandeira = 'visa_master';
            UPDATE taxas_pagamento SET taxa_percentual = 12.39 WHERE forma_pagamento = 'credito' AND parcelas = 12 AND grupo_bandeira = 'visa_master';

            INSERT INTO taxas_pagamento (forma_pagamento, parcelas, grupo_bandeira, taxa_percentual) VALUES
            ('credito', 13, 'visa_master', 15.39),
            ('credito', 14, 'visa_master', 16.01),
            ('credito', 15, 'visa_master', 16.65),
            ('credito', 16, 'visa_master', 17.31),
            ('credito', 17, 'visa_master', 18.00),
            ('credito', 18, 'visa_master', 18.72),
            ('credito', 19, 'visa_master', 19.36),
            ('credito', 20, 'visa_master', 20.00),
            ('credito', 21, 'visa_master', 20.64);
        ",
        kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:financeiro.db", migrations)
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}