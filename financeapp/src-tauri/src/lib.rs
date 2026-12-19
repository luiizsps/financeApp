use tauri_plugin_dialog::DialogExt;
use tauri_plugin_sql::{Migration, MigrationKind};

const TAMANHO_MAXIMO_IMPORTACAO: u64 = 20 * 1024 * 1024;

/// Abre a janela "Salvar como" e grava o arquivo. Retorna `None` se o usuário cancelar.
#[tauri::command]
async fn exportar_arquivo(
    app: tauri::AppHandle,
    nome_sugerido: String,
    conteudo: String,
) -> Result<Option<String>, String> {
    let Some(escolhido) = app
        .dialog()
        .file()
        .add_filter("FinanceApp", &["json"])
        .set_file_name(nome_sugerido)
        .blocking_save_file()
    else {
        return Ok(None);
    };

    let mut caminho = escolhido.into_path().map_err(|e| e.to_string())?;
    if caminho.extension().is_none() {
        caminho.set_extension("json");
        // A janela só confirmou a substituição do nome sem extensão.
        if caminho.exists() {
            return Err(format!("O arquivo {} já existe.", caminho.display()));
        }
    }
    std::fs::write(&caminho, conteudo).map_err(|e| e.to_string())?;
    Ok(Some(caminho.display().to_string()))
}

/// Abre a janela de seleção e lê o arquivo. Retorna `None` se o usuário cancelar.
#[tauri::command]
async fn importar_arquivo(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let Some(escolhido) = app
        .dialog()
        .file()
        .add_filter("FinanceApp", &["json"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };

    let caminho = escolhido.into_path().map_err(|e| e.to_string())?;
    let tamanho = std::fs::metadata(&caminho).map_err(|e| e.to_string())?.len();
    if tamanho > TAMANHO_MAXIMO_IMPORTACAO {
        return Err("Arquivo grande demais para ser uma exportação do FinanceApp.".into());
    }
    std::fs::read_to_string(&caminho)
        .map(Some)
        .map_err(|e| e.to_string())
}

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
        Migration {
            version: 5,
            description: "add_sync_columns_and_tombstones",
            // O uuid das linhas antigas é derivado do conteúdo para que cópias do
            // mesmo banco em dispositivos diferentes recebam o mesmo identificador.
            sql: "
                ALTER TABLE transacoes ADD COLUMN uuid TEXT;
                ALTER TABLE transacoes ADD COLUMN atualizado_em TEXT;

                UPDATE transacoes SET
                    uuid = printf('legado-%d-%s-%s-%d', id, strftime('%Y%m%d%H%M%S', criado_em), operador, CAST(ROUND(valor_transferido * 100) AS INTEGER)),
                    atualizado_em = strftime('%Y-%m-%dT%H:%M:%fZ', criado_em, 'utc');

                CREATE UNIQUE INDEX idx_transacoes_uuid ON transacoes(uuid);

                CREATE TABLE transacoes_excluidas (
                    uuid TEXT PRIMARY KEY,
                    excluido_em TEXT NOT NULL
                );

                CREATE TRIGGER trg_transacoes_excluidas AFTER DELETE ON transacoes
                BEGIN
                    INSERT OR IGNORE INTO transacoes_excluidas (uuid, excluido_em)
                    VALUES (OLD.uuid, MAX(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), OLD.atualizado_em));
                END;
            ",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 6,
            description: "remove_fee_from_expenses",
            // atualizado_em não muda: cada dispositivo faz a mesma correção, e ela
            // não deve vencer uma edição real feita em outro lugar.
            sql: "UPDATE transacoes SET taxa_percentual = 0, valor_final = valor_transferido WHERE categoria = 'saida';",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 7,
            description: "allow_establishment_as_operator",
            // O SQLite não altera um CHECK existente, então a tabela é recriada.
            // O DROP leva junto os índices e o trigger, e não dispara o trigger.
            sql: "
                CREATE TABLE transacoes_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    operador TEXT NOT NULL CHECK(operador IN ('NEI', 'ZE', 'ESTABELECIMENTO')),
                    categoria TEXT NOT NULL CHECK(categoria IN ('entrada', 'saida', 'poupanca')),
                    descricao TEXT,
                    valor_transferido REAL NOT NULL CHECK(valor_transferido > 0),
                    forma_pagamento TEXT NOT NULL CHECK(forma_pagamento IN ('credito', 'debito', 'pix', 'dinheiro')),
                    taxa_percentual REAL NOT NULL CHECK(taxa_percentual >= 0),
                    valor_final REAL NOT NULL CHECK(valor_final > 0),
                    data TEXT NOT NULL,
                    criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                    bandeira TEXT CHECK(bandeira IN ('visa','mastercard','elo','amex','outra')),
                    parcelas INTEGER CHECK(parcelas IS NULL OR (parcelas >= 1 AND parcelas <= 21)),
                    uuid TEXT,
                    atualizado_em TEXT
                );

                INSERT INTO transacoes_new (id, operador, categoria, descricao, valor_transferido, forma_pagamento, taxa_percentual, valor_final, data, criado_em, bandeira, parcelas, uuid, atualizado_em)
                SELECT id, operador, categoria, descricao, valor_transferido, forma_pagamento, taxa_percentual, valor_final, data, criado_em, bandeira, parcelas, uuid, atualizado_em FROM transacoes;

                DROP TABLE transacoes;
                ALTER TABLE transacoes_new RENAME TO transacoes;

                CREATE INDEX idx_transacoes_data ON transacoes(data);
                CREATE INDEX idx_transacoes_categoria ON transacoes(categoria);
                CREATE UNIQUE INDEX idx_transacoes_uuid ON transacoes(uuid);

                CREATE TRIGGER trg_transacoes_excluidas AFTER DELETE ON transacoes
                BEGIN
                    INSERT OR IGNORE INTO transacoes_excluidas (uuid, excluido_em)
                    VALUES (OLD.uuid, MAX(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), OLD.atualizado_em));
                END;
            ",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 8,
            description: "add_card_machines",
            // Até aqui só existia a Ton. Saídas não passam pelas nossas máquinas.
            // atualizado_em não muda: todo dispositivo faz a mesma atribuição.
            sql: "
                ALTER TABLE transacoes ADD COLUMN maquina TEXT CHECK(maquina IN ('tom', 'sumup'));
                UPDATE transacoes SET maquina = 'tom' WHERE forma_pagamento IN ('credito', 'debito') AND categoria <> 'saida';

                CREATE TABLE taxas_pagamento_new (
                    maquina TEXT NOT NULL CHECK(maquina IN ('nenhuma', 'tom', 'sumup')),
                    forma_pagamento TEXT NOT NULL CHECK(forma_pagamento IN ('credito', 'debito', 'pix', 'dinheiro')),
                    parcelas INTEGER NOT NULL DEFAULT 1,
                    grupo_bandeira TEXT NOT NULL DEFAULT 'geral' CHECK(grupo_bandeira IN ('geral', 'visa_master', 'elo_amex')),
                    taxa_percentual REAL NOT NULL DEFAULT 0 CHECK(taxa_percentual >= 0),
                    PRIMARY KEY (maquina, forma_pagamento, parcelas, grupo_bandeira)
                );

                INSERT INTO taxas_pagamento_new (maquina, forma_pagamento, parcelas, grupo_bandeira, taxa_percentual)
                SELECT CASE WHEN forma_pagamento IN ('credito', 'debito') THEN 'tom' ELSE 'nenhuma' END,
                       forma_pagamento, parcelas, grupo_bandeira, taxa_percentual
                FROM taxas_pagamento;

                DROP TABLE taxas_pagamento;
                ALTER TABLE taxas_pagamento_new RENAME TO taxas_pagamento;

                INSERT INTO taxas_pagamento (maquina, forma_pagamento, parcelas, grupo_bandeira, taxa_percentual) VALUES
                ('sumup', 'debito', 1, 'visa_master', 0.99), ('sumup', 'debito', 1, 'elo_amex', 2.19),
                ('sumup', 'credito', 1, 'visa_master', 3.19), ('sumup', 'credito', 1, 'elo_amex', 4.39),
                ('sumup', 'credito', 2, 'visa_master', 4.49), ('sumup', 'credito', 2, 'elo_amex', 5.49),
                ('sumup', 'credito', 3, 'visa_master', 5.29), ('sumup', 'credito', 3, 'elo_amex', 6.29),
                ('sumup', 'credito', 4, 'visa_master', 5.99), ('sumup', 'credito', 4, 'elo_amex', 6.99),
                ('sumup', 'credito', 5, 'visa_master', 6.79), ('sumup', 'credito', 5, 'elo_amex', 7.79),
                ('sumup', 'credito', 6, 'visa_master', 7.79), ('sumup', 'credito', 6, 'elo_amex', 8.79),
                ('sumup', 'credito', 7, 'visa_master', 8.79), ('sumup', 'credito', 7, 'elo_amex', 9.79),
                ('sumup', 'credito', 8, 'visa_master', 9.69), ('sumup', 'credito', 8, 'elo_amex', 10.69),
                ('sumup', 'credito', 9, 'visa_master', 10.29), ('sumup', 'credito', 9, 'elo_amex', 11.29),
                ('sumup', 'credito', 10, 'visa_master', 10.79), ('sumup', 'credito', 10, 'elo_amex', 11.79),
                ('sumup', 'credito', 11, 'visa_master', 11.79), ('sumup', 'credito', 11, 'elo_amex', 12.79),
                ('sumup', 'credito', 12, 'visa_master', 12.29), ('sumup', 'credito', 12, 'elo_amex', 13.29);
            ",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 9,
            description: "allow_savings_withdrawals",
            // Recria a tabela para ampliar o CHECK de categoria (ver a versão 7).
            sql: "
                CREATE TABLE transacoes_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    operador TEXT NOT NULL CHECK(operador IN ('NEI', 'ZE', 'ESTABELECIMENTO')),
                    categoria TEXT NOT NULL CHECK(categoria IN ('entrada', 'saida', 'poupanca', 'retirada_poupanca')),
                    descricao TEXT,
                    valor_transferido REAL NOT NULL CHECK(valor_transferido > 0),
                    forma_pagamento TEXT NOT NULL CHECK(forma_pagamento IN ('credito', 'debito', 'pix', 'dinheiro')),
                    taxa_percentual REAL NOT NULL CHECK(taxa_percentual >= 0),
                    valor_final REAL NOT NULL CHECK(valor_final > 0),
                    data TEXT NOT NULL,
                    criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                    bandeira TEXT CHECK(bandeira IN ('visa','mastercard','elo','amex','outra')),
                    parcelas INTEGER CHECK(parcelas IS NULL OR (parcelas >= 1 AND parcelas <= 21)),
                    uuid TEXT,
                    atualizado_em TEXT,
                    maquina TEXT CHECK(maquina IN ('tom', 'sumup'))
                );

                INSERT INTO transacoes_new (id, operador, categoria, descricao, valor_transferido, forma_pagamento, taxa_percentual, valor_final, data, criado_em, bandeira, parcelas, uuid, atualizado_em, maquina)
                SELECT id, operador, categoria, descricao, valor_transferido, forma_pagamento, taxa_percentual, valor_final, data, criado_em, bandeira, parcelas, uuid, atualizado_em, maquina FROM transacoes;

                DROP TABLE transacoes;
                ALTER TABLE transacoes_new RENAME TO transacoes;

                CREATE INDEX idx_transacoes_data ON transacoes(data);
                CREATE INDEX idx_transacoes_categoria ON transacoes(categoria);
                CREATE UNIQUE INDEX idx_transacoes_uuid ON transacoes(uuid);

                CREATE TRIGGER trg_transacoes_excluidas AFTER DELETE ON transacoes
                BEGIN
                    INSERT OR IGNORE INTO transacoes_excluidas (uuid, excluido_em)
                    VALUES (OLD.uuid, MAX(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), OLD.atualizado_em));
                END;
            ",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 10,
            description: "add_transfers_between_accounts",
            // operador é a origem e operador_destino, o destino. Recria a tabela para ampliar o CHECK (ver a versão 7).
            sql: "
                CREATE TABLE transacoes_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    operador TEXT NOT NULL CHECK(operador IN ('NEI', 'ZE', 'ESTABELECIMENTO')),
                    categoria TEXT NOT NULL CHECK(categoria IN ('entrada', 'saida', 'poupanca', 'retirada_poupanca', 'transferencia')),
                    descricao TEXT,
                    valor_transferido REAL NOT NULL CHECK(valor_transferido > 0),
                    forma_pagamento TEXT NOT NULL CHECK(forma_pagamento IN ('credito', 'debito', 'pix', 'dinheiro')),
                    taxa_percentual REAL NOT NULL CHECK(taxa_percentual >= 0),
                    valor_final REAL NOT NULL CHECK(valor_final > 0),
                    data TEXT NOT NULL,
                    criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                    bandeira TEXT CHECK(bandeira IN ('visa','mastercard','elo','amex','outra')),
                    parcelas INTEGER CHECK(parcelas IS NULL OR (parcelas >= 1 AND parcelas <= 21)),
                    uuid TEXT,
                    atualizado_em TEXT,
                    maquina TEXT CHECK(maquina IN ('tom', 'sumup')),
                    operador_destino TEXT CHECK(operador_destino IN ('NEI', 'ZE', 'ESTABELECIMENTO')),
                    CHECK((categoria = 'transferencia') = (operador_destino IS NOT NULL)),
                    CHECK(operador_destino <> operador)
                );

                INSERT INTO transacoes_new (id, operador, categoria, descricao, valor_transferido, forma_pagamento, taxa_percentual, valor_final, data, criado_em, bandeira, parcelas, uuid, atualizado_em, maquina)
                SELECT id, operador, categoria, descricao, valor_transferido, forma_pagamento, taxa_percentual, valor_final, data, criado_em, bandeira, parcelas, uuid, atualizado_em, maquina FROM transacoes;

                DROP TABLE transacoes;
                ALTER TABLE transacoes_new RENAME TO transacoes;

                CREATE INDEX idx_transacoes_data ON transacoes(data);
                CREATE INDEX idx_transacoes_categoria ON transacoes(categoria);
                CREATE UNIQUE INDEX idx_transacoes_uuid ON transacoes(uuid);

                CREATE TRIGGER trg_transacoes_excluidas AFTER DELETE ON transacoes
                BEGIN
                    INSERT OR IGNORE INTO transacoes_excluidas (uuid, excluido_em)
                    VALUES (OLD.uuid, MAX(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), OLD.atualizado_em));
                END;
            ",
            kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:financeiro.db", migrations)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![exportar_arquivo, importar_arquivo])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}