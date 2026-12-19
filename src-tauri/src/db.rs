use rusqlite::{params, Connection, OptionalExtension, Result};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JobProcess {
    pub id: Option<i64>,
    pub process_name: String,
    pub supplier: String,
    pub size_lw: String,
    pub calc_mode: String,
    pub qty: Option<f64>,
    pub rate: Option<f64>,
    pub amount: f64,
    pub prev_rate: String,
}

fn default_gsm_unit() -> String {
    "GSM".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JobOrder {
    pub id: Option<i64>,
    pub job_no: String,
    pub order_date: String,
    pub month: String,
    pub serial_no: String,
    pub pro_code: String,
    #[serde(default)]
    pub batch_no: String,
    #[serde(default)]
    pub order_rate: f64,
    #[serde(default)]
    pub prev_order_rate: String,
    pub req_qty: i64,
    pub party_name: String,
    pub job_name: String,
    pub color_spec: String,
    pub sp_color: String,
    pub material_name: String,
    pub gsm: i64,
    #[serde(default = "default_gsm_unit")]
    pub gsm_unit: String,
    pub paper_rate: f64,
    pub prev_paper_rate: String,
    pub paper_supplier: String,
    pub sheets: i64,
    pub part: i64,
    pub print_qty: i64,
    pub ups: i64,
    #[serde(default)]
    pub final_cnt: Option<i64>,
    pub material_size_lw: String,
    pub job_size_lw: String,
    pub corrugation_size: String,
    pub corrugation_gsm: String,
    pub reel_decal: String,
    pub remarks: String,
    pub job_status: String,
    #[serde(default)]
    pub challan_no: String,
    #[serde(default)]
    pub challan_date: String,
    #[serde(default)]
    pub packets_json: String,
    pub bill_status: String,
    pub bill_no: String,
    pub bill_date: String,
    pub final_supply: Option<i64>,
    pub supply_rate: f64,
    pub prev_supply_rate: String,
    #[serde(default)]
    pub stock_printing_place: String,
    #[serde(default)]
    pub stock_opening: i64,
    #[serde(default)]
    pub stock_inward: i64,
    #[serde(default)]
    pub stock_inward_date: String,
    #[serde(default)]
    pub stock_issued_date: String,
    pub processes: Vec<JobProcess>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StockEntry {
    pub id: Option<i64>,
    pub job_order_id: Option<i64>,
    pub printing_place: String,
    pub material_name: String,
    pub size_lw: String,
    pub gsm: i64,
    pub entry_type: String,
    pub sheets_in: i64,
    pub sheets_out: i64,
    pub entry_date: String,
    pub reference_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StockLastUsedJob {
    pub job_id: i64,
    pub serial_no: String,
    pub job_no: String,
    pub party_name: String,
    pub job_name: String,
    pub used_date: String,
    pub sheets_used: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StockBucket {
    pub key: String,
    pub printing_place: String,
    pub material_name: String,
    pub size_lw: String,
    pub gsm: i64,
    pub opening: i64,
    pub inward: i64,
    pub issued: i64,
    pub closing: i64,
    pub last_used_job: Option<StockLastUsedJob>,
    pub entries: Vec<StockEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NextNumbers {
    pub next_job_no: String,
    pub next_serial_no: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub imported: usize,
    pub skipped: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FormSuggestions {
    pub parties: Vec<String>,
    pub job_names: Vec<String>,
    pub colors: Vec<String>,
    pub special_colors: Vec<String>,
    pub materials: Vec<String>,
    pub paper_suppliers: Vec<String>,
    pub process_suppliers: Vec<String>,
    pub process_suppliers_by_name: BTreeMap<String, Vec<String>>,
    pub printing_places: Vec<String>,
    pub material_sizes: Vec<String>,
    pub job_sizes: Vec<String>,
    pub custom_processes: Vec<String>,
}

pub fn init_db(db_path: &Path) -> Result<Connection> {
    if let Some(parent) = db_path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let conn = Connection::open(db_path)?;
    conn.execute_batch(
        "
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS clients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            party_name TEXT NOT NULL UNIQUE,
            contact_person TEXT DEFAULT '',
            phone TEXT DEFAULT '',
            gst_number TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS suppliers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            category TEXT DEFAULT '',
            phone TEXT DEFAULT ''
        );

        -- Note: serial_no is UNIQUE per order; job_no is NOT unique (repeat orders reuse job_no)
        CREATE TABLE IF NOT EXISTS job_orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_no TEXT NOT NULL,
            serial_no TEXT NOT NULL UNIQUE,
            pro_code TEXT DEFAULT '',
            batch_no TEXT DEFAULT '',
            order_rate REAL DEFAULT 0,
            prev_order_rate TEXT DEFAULT '',
            order_date TEXT NOT NULL,
            month TEXT DEFAULT '',
            client_id INTEGER NOT NULL REFERENCES clients(id),
            job_name TEXT NOT NULL,
            color_spec TEXT DEFAULT '',
            sp_color TEXT DEFAULT '',
            material_name TEXT DEFAULT '',
            gsm INTEGER DEFAULT 0,
            gsm_unit TEXT DEFAULT 'GSM',
            paper_rate REAL DEFAULT 0,
            prev_paper_rate TEXT DEFAULT '',
            paper_supplier TEXT DEFAULT '',
            req_qty INTEGER NOT NULL DEFAULT 0,
            sheets INTEGER DEFAULT 0,
            part INTEGER DEFAULT 1,
            print_qty INTEGER DEFAULT 0,
            ups INTEGER DEFAULT 1,
            final_cnt INTEGER,
            material_size_lw TEXT DEFAULT '',
            job_size_lw TEXT DEFAULT '',
            corrugation_size TEXT DEFAULT '',
            corrugation_gsm TEXT DEFAULT '',
            reel_decal TEXT DEFAULT '',
            remarks TEXT DEFAULT '',
            job_status TEXT NOT NULL DEFAULT 'In Progress',
            challan_no TEXT DEFAULT '',
            challan_date TEXT DEFAULT '',
            packets_json TEXT DEFAULT '',
            bill_status TEXT NOT NULL DEFAULT 'Bill Pending',
            bill_no TEXT DEFAULT '',
            bill_date TEXT DEFAULT '',
            final_supply INTEGER,
            supply_rate REAL DEFAULT 0,
            prev_supply_rate TEXT DEFAULT '',
            stock_printing_place TEXT DEFAULT '',
            stock_opening INTEGER DEFAULT 0,
            stock_inward INTEGER DEFAULT 0,
            stock_inward_date TEXT DEFAULT '',
            stock_issued_date TEXT DEFAULT '',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS job_processes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_order_id INTEGER NOT NULL REFERENCES job_orders(id) ON DELETE CASCADE,
            process_name TEXT NOT NULL,
            supplier_id INTEGER REFERENCES suppliers(id),
            supplier_name TEXT DEFAULT '',
            size_lw TEXT DEFAULT '',
            calc_mode TEXT NOT NULL DEFAULT 'unit',
            qty REAL,
            rate REAL,
            amount REAL NOT NULL DEFAULT 0,
            prev_rate TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS stock_ledger (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_order_id INTEGER REFERENCES job_orders(id) ON DELETE CASCADE,
            printing_place TEXT NOT NULL,
            material_name TEXT NOT NULL,
            size_lw TEXT NOT NULL,
            gsm INTEGER NOT NULL DEFAULT 0,
            entry_type TEXT NOT NULL,
            sheets_in INTEGER NOT NULL DEFAULT 0,
            sheets_out INTEGER NOT NULL DEFAULT 0,
            entry_date TEXT NOT NULL,
            reference_note TEXT DEFAULT '',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_clients_party_name ON clients(party_name);
        CREATE INDEX IF NOT EXISTS idx_jobs_client_date ON job_orders(client_id, order_date DESC);
        CREATE INDEX IF NOT EXISTS idx_jobs_job_no_date ON job_orders(job_no, order_date DESC);
        CREATE INDEX IF NOT EXISTS idx_jobs_pro_code_date ON job_orders(pro_code, order_date DESC);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_serial_no ON job_orders(serial_no);
        CREATE INDEX IF NOT EXISTS idx_stock_bucket ON stock_ledger(printing_place, size_lw, gsm);
        ",
    )?;

    // Safe migration for existing databases created before v0.1.5 / v0.1.12
    for alter in [
        "ALTER TABLE job_orders ADD COLUMN stock_printing_place TEXT DEFAULT ''",
        "ALTER TABLE job_orders ADD COLUMN stock_opening INTEGER DEFAULT 0",
        "ALTER TABLE job_orders ADD COLUMN stock_inward INTEGER DEFAULT 0",
        "ALTER TABLE job_orders ADD COLUMN stock_inward_date TEXT DEFAULT ''",
        "ALTER TABLE job_orders ADD COLUMN stock_issued_date TEXT DEFAULT ''",
        "ALTER TABLE job_orders ADD COLUMN batch_no TEXT DEFAULT ''",
        "ALTER TABLE job_orders ADD COLUMN order_rate REAL DEFAULT 0",
        "ALTER TABLE job_orders ADD COLUMN prev_order_rate TEXT DEFAULT ''",
        "ALTER TABLE job_orders ADD COLUMN final_cnt INTEGER",
        "ALTER TABLE job_orders ADD COLUMN gsm_unit TEXT DEFAULT 'GSM'",
        "ALTER TABLE job_orders ADD COLUMN challan_no TEXT DEFAULT ''",
        "ALTER TABLE job_orders ADD COLUMN challan_date TEXT DEFAULT ''",
        "ALTER TABLE job_orders ADD COLUMN packets_json TEXT DEFAULT ''",
    ] {
        let _ = conn.execute(alter, []);
    }

    let count: i64 = conn.query_row("SELECT COUNT(*) FROM job_orders", [], |r| r.get(0))?;
    if count == 0 {
        seed_sample_data(&conn)?;
    }

    Ok(conn)
}

fn ensure_client(conn: &Connection, party_name: &str) -> Result<i64> {
    let trimmed = party_name.trim();
    conn.execute(
        "INSERT OR IGNORE INTO clients (party_name) VALUES (?1)",
        params![trimmed],
    )?;
    conn.query_row(
        "SELECT id FROM clients WHERE party_name = ?1",
        params![trimmed],
        |row| row.get(0),
    )
}

fn ensure_supplier(conn: &Connection, name: &str) -> Result<Option<i64>> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    conn.execute(
        "INSERT OR IGNORE INTO suppliers (name) VALUES (?1)",
        params![trimmed],
    )?;
    let id: i64 = conn.query_row(
        "SELECT id FROM suppliers WHERE name = ?1",
        params![trimmed],
        |row| row.get(0),
    )?;
    Ok(Some(id))
}

pub fn create_job(conn: &mut Connection, job: &JobOrder) -> Result<i64> {
    let tx = conn.transaction()?;
    let client_id = ensure_client(&tx, &job.party_name)?;

    tx.execute(
        "INSERT INTO job_orders (
            job_no, serial_no, pro_code, order_date, month, client_id, job_name,
            color_spec, sp_color, material_name, gsm, paper_rate, prev_paper_rate,
            paper_supplier, req_qty, sheets, part, print_qty, ups,
            material_size_lw, job_size_lw, corrugation_size, corrugation_gsm,
            reel_decal, remarks, job_status, bill_status, bill_no, bill_date,
            final_supply, supply_rate, prev_supply_rate,
            stock_printing_place, stock_opening, stock_inward, stock_inward_date, stock_issued_date,
            batch_no, order_rate, prev_order_rate, final_cnt,
            gsm_unit, challan_no, challan_date, packets_json
        ) VALUES (
            ?1, ?2, ?3, ?4, ?5, ?6, ?7,
            ?8, ?9, ?10, ?11, ?12, ?13,
            ?14, ?15, ?16, ?17, ?18, ?19,
            ?20, ?21, ?22, ?23,
            ?24, ?25, ?26, ?27, ?28, ?29,
            ?30, ?31, ?32,
            ?33, ?34, ?35, ?36, ?37,
            ?38, ?39, ?40, ?41,
            ?42, ?43, ?44, ?45
        )",
        params![
            job.job_no.trim(),
            job.serial_no.trim(),
            job.pro_code.trim(),
            job.order_date,
            job.month,
            client_id,
            job.job_name.trim(),
            job.color_spec,
            job.sp_color,
            job.material_name,
            job.gsm,
            job.paper_rate,
            job.prev_paper_rate,
            job.paper_supplier,
            job.req_qty,
            job.sheets,
            job.part,
            job.print_qty,
            job.ups,
            format_canonical_size(&job.material_size_lw),
            format_canonical_size(&job.job_size_lw),
            format_canonical_size(&job.corrugation_size),
            job.corrugation_gsm,
            job.reel_decal,
            job.remarks,
            job.job_status,
            job.bill_status,
            job.bill_no,
            job.bill_date,
            job.final_supply,
            job.supply_rate,
            job.prev_supply_rate,
            job.stock_printing_place.trim(),
            job.stock_opening,
            job.stock_inward,
            job.stock_inward_date,
            job.stock_issued_date,
            job.batch_no.trim(),
            job.order_rate,
            job.prev_order_rate,
            job.final_cnt,
            if job.gsm_unit.trim().eq_ignore_ascii_case("KG") { "KG" } else { "GSM" },
            job.challan_no.trim(),
            job.challan_date,
            job.packets_json,
        ],
    )?;

    let job_id = tx.last_insert_rowid();

    for p in &job.processes {
        let supplier_id = ensure_supplier(&tx, &p.supplier)?;
        tx.execute(
            "INSERT INTO job_processes (
                job_order_id, process_name, supplier_id, supplier_name,
                size_lw, calc_mode, qty, rate, amount, prev_rate
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                job_id,
                p.process_name,
                supplier_id,
                p.supplier,
                format_canonical_size(&p.size_lw),
                p.calc_mode,
                p.qty,
                p.rate,
                p.amount,
                p.prev_rate,
            ],
        )?;
    }

    // Automatically post Material & Stock Ledger transactions for this job
    let printing_place = if !job.stock_printing_place.trim().is_empty() {
        job.stock_printing_place.trim().to_string()
    } else {
        job.processes
            .iter()
            .find(|p| p.process_name.eq_ignore_ascii_case("Offset Printing") && !p.supplier.trim().is_empty())
            .map(|p| p.supplier.trim().to_string())
            .unwrap_or_default()
    };

    if !printing_place.is_empty() && !job.material_name.trim().is_empty() && !job.material_size_lw.trim().is_empty() {
        if job.stock_inward > 0 {
            let inw_date = if job.stock_inward_date.trim().is_empty() {
                job.order_date.as_str()
            } else {
                job.stock_inward_date.as_str()
            };
            let ref_note = format!(
                "Sr. #{} • Job #{} ({})",
                job.serial_no.trim(),
                job.job_no.trim(),
                job.paper_supplier.trim()
            );
            tx.execute(
                "INSERT INTO stock_ledger (
                    job_order_id, printing_place, material_name, size_lw, gsm,
                    entry_type, sheets_in, sheets_out, entry_date, reference_note
                ) VALUES (?1, ?2, ?3, ?4, ?5, 'Purchase / Inward', ?6, 0, ?7, ?8)",
                params![
                    job_id,
                    printing_place,
                    job.material_name.trim(),
                    format_canonical_size(&job.material_size_lw),
                    job.gsm,
                    job.stock_inward,
                    inw_date,
                    ref_note,
                ],
            )?;
        }

        if job.sheets > 0 {
            let iss_date = if job.stock_issued_date.trim().is_empty() {
                job.order_date.as_str()
            } else {
                job.stock_issued_date.as_str()
            };
            let ref_note = format!(
                "Sr. #{} • Job #{} ({})",
                job.serial_no.trim(),
                job.job_no.trim(),
                job.job_name.trim()
            );
            tx.execute(
                "INSERT INTO stock_ledger (
                    job_order_id, printing_place, material_name, size_lw, gsm,
                    entry_type, sheets_in, sheets_out, entry_date, reference_note
                ) VALUES (?1, ?2, ?3, ?4, ?5, 'Issued to Machine', 0, ?6, ?7, ?8)",
                params![
                    job_id,
                    printing_place,
                    job.material_name.trim(),
                    format_canonical_size(&job.material_size_lw),
                    job.gsm,
                    job.sheets,
                    iss_date,
                    ref_note,
                ],
            )?;
        }
    }

    tx.commit()?;
    Ok(job_id)
}

fn load_processes(conn: &Connection, job_id: i64) -> Result<Vec<JobProcess>> {
    let mut stmt = conn.prepare(
        "SELECT id, process_name, supplier_name, size_lw, calc_mode, qty, rate, amount, prev_rate
         FROM job_processes
         WHERE job_order_id = ?1
         ORDER BY id ASC",
    )?;
    let rows = stmt.query_map(params![job_id], |r| {
        Ok(JobProcess {
            id: Some(r.get(0)?),
            process_name: r.get(1)?,
            supplier: r.get(2)?,
            size_lw: r.get(3)?,
            calc_mode: r.get(4)?,
            qty: r.get(5)?,
            rate: r.get(6)?,
            amount: r.get(7)?,
            prev_rate: r.get(8)?,
        })
    })?;
    let mut list = Vec::new();
    for item in rows {
        list.push(item?);
    }
    Ok(list)
}

pub fn load_job_by_id(conn: &Connection, job_id: i64) -> Result<Option<JobOrder>> {
    let job_opt = conn
        .query_row(
            "SELECT
                j.id, j.job_no, j.order_date, j.month, j.serial_no, j.pro_code,
                j.req_qty, c.party_name, j.job_name, j.color_spec, j.sp_color,
                j.material_name, j.gsm, j.paper_rate, j.prev_paper_rate, j.paper_supplier,
                j.sheets, j.part, j.print_qty, j.ups, j.material_size_lw, j.job_size_lw,
                j.corrugation_size, j.corrugation_gsm, j.reel_decal, j.remarks,
                j.job_status, j.bill_status, j.bill_no, j.bill_date,
                j.final_supply, j.supply_rate, j.prev_supply_rate,
                COALESCE(j.stock_printing_place, ''), COALESCE(j.stock_opening, 0),
                COALESCE(j.stock_inward, 0), COALESCE(j.stock_inward_date, ''),
                COALESCE(j.stock_issued_date, ''),
                COALESCE(j.batch_no, ''), COALESCE(j.order_rate, 0), COALESCE(j.prev_order_rate, ''),
                j.final_cnt,
                COALESCE(NULLIF(j.gsm_unit, ''), 'GSM'),
                COALESCE(j.challan_no, ''),
                COALESCE(j.challan_date, ''),
                COALESCE(j.packets_json, '')
             FROM job_orders j
             INNER JOIN clients c ON c.id = j.client_id
             WHERE j.id = ?1",
            params![job_id],
            |r| {
                Ok(JobOrder {
                    id: Some(r.get(0)?),
                    job_no: r.get(1)?,
                    order_date: r.get(2)?,
                    month: r.get(3)?,
                    serial_no: r.get(4)?,
                    pro_code: r.get(5)?,
                    req_qty: r.get(6)?,
                    party_name: r.get(7)?,
                    job_name: r.get(8)?,
                    color_spec: r.get(9)?,
                    sp_color: r.get(10)?,
                    material_name: r.get(11)?,
                    gsm: r.get(12)?,
                    paper_rate: r.get(13)?,
                    prev_paper_rate: r.get(14)?,
                    paper_supplier: r.get(15)?,
                    sheets: r.get(16)?,
                    part: r.get(17)?,
                    print_qty: r.get(18)?,
                    ups: r.get(19)?,
                    material_size_lw: r.get(20)?,
                    job_size_lw: r.get(21)?,
                    corrugation_size: r.get(22)?,
                    corrugation_gsm: r.get(23)?,
                    reel_decal: r.get(24)?,
                    remarks: r.get(25)?,
                    job_status: r.get(26)?,
                    bill_status: r.get(27)?,
                    bill_no: r.get(28)?,
                    bill_date: r.get(29)?,
                    final_supply: r.get(30)?,
                    supply_rate: r.get(31)?,
                    prev_supply_rate: r.get(32)?,
                    stock_printing_place: r.get(33)?,
                    stock_opening: r.get(34)?,
                    stock_inward: r.get(35)?,
                    stock_inward_date: r.get(36)?,
                    stock_issued_date: r.get(37)?,
                    batch_no: r.get(38)?,
                    order_rate: r.get(39)?,
                    prev_order_rate: r.get(40)?,
                    final_cnt: r.get(41)?,
                    gsm_unit: r.get(42)?,
                    challan_no: r.get(43)?,
                    challan_date: r.get(44)?,
                    packets_json: r.get(45)?,
                    processes: Vec::new(),
                })
            },
        )
        .optional()?;

    if let Some(mut job) = job_opt {
        job.processes = load_processes(conn, job_id)?;
        Ok(Some(job))
    } else {
        Ok(None)
    }
}

pub fn list_jobs(
    conn: &Connection,
    search: Option<String>,
    job_status: Option<String>,
    bill_status: Option<String>,
) -> Result<Vec<JobOrder>> {
    let q = search.unwrap_or_default().trim().to_lowercase();
    let like_pattern = format!("%{}%", q);
    let js = job_status.unwrap_or_else(|| "ALL".to_string());
    let bs = bill_status.unwrap_or_else(|| "ALL".to_string());

    let mut stmt = conn.prepare(
        "SELECT
            j.id, j.job_no, j.order_date, j.month, j.serial_no, j.pro_code,
            j.req_qty, c.party_name, j.job_name, j.color_spec, j.sp_color,
            j.material_name, j.gsm, j.paper_rate, j.prev_paper_rate, j.paper_supplier,
            j.sheets, j.part, j.print_qty, j.ups, j.material_size_lw, j.job_size_lw,
            j.corrugation_size, j.corrugation_gsm, j.reel_decal, j.remarks,
            j.job_status, j.bill_status, j.bill_no, j.bill_date,
            j.final_supply, j.supply_rate, j.prev_supply_rate,
            COALESCE(j.stock_printing_place, ''), COALESCE(j.stock_opening, 0),
            COALESCE(j.stock_inward, 0), COALESCE(j.stock_inward_date, ''),
            COALESCE(j.stock_issued_date, ''),
            COALESCE(j.batch_no, ''), COALESCE(j.order_rate, 0), COALESCE(j.prev_order_rate, ''),
            j.final_cnt,
            COALESCE(NULLIF(j.gsm_unit, ''), 'GSM'),
            COALESCE(j.challan_no, ''),
            COALESCE(j.challan_date, ''),
            COALESCE(j.packets_json, '')
         FROM job_orders j
         INNER JOIN clients c ON c.id = j.client_id
         WHERE (?1 = ''
                OR LOWER(c.party_name) LIKE ?2
                OR LOWER(j.pro_code) LIKE ?2
                OR LOWER(j.job_no) LIKE ?2
                OR LOWER(j.serial_no) LIKE ?2
                OR LOWER(j.job_name) LIKE ?2)
           AND (?3 = 'ALL' OR j.job_status = ?3)
           AND (?4 = 'ALL' OR j.bill_status = ?4)
         ORDER BY j.order_date DESC, CAST(j.serial_no AS INTEGER) DESC, j.id DESC",
    )?;

    let rows = stmt.query_map(params![q, like_pattern, js, bs], |r| {
        Ok(JobOrder {
            id: Some(r.get(0)?),
            job_no: r.get(1)?,
            order_date: r.get(2)?,
            month: r.get(3)?,
            serial_no: r.get(4)?,
            pro_code: r.get(5)?,
            req_qty: r.get(6)?,
            party_name: r.get(7)?,
            job_name: r.get(8)?,
            color_spec: r.get(9)?,
            sp_color: r.get(10)?,
            material_name: r.get(11)?,
            gsm: r.get(12)?,
            paper_rate: r.get(13)?,
            prev_paper_rate: r.get(14)?,
            paper_supplier: r.get(15)?,
            sheets: r.get(16)?,
            part: r.get(17)?,
            print_qty: r.get(18)?,
            ups: r.get(19)?,
            material_size_lw: r.get(20)?,
            job_size_lw: r.get(21)?,
            corrugation_size: r.get(22)?,
            corrugation_gsm: r.get(23)?,
            reel_decal: r.get(24)?,
            remarks: r.get(25)?,
            job_status: r.get(26)?,
            bill_status: r.get(27)?,
            bill_no: r.get(28)?,
            bill_date: r.get(29)?,
            final_supply: r.get(30)?,
            supply_rate: r.get(31)?,
            prev_supply_rate: r.get(32)?,
            stock_printing_place: r.get(33)?,
            stock_opening: r.get(34)?,
            stock_inward: r.get(35)?,
            stock_inward_date: r.get(36)?,
            stock_issued_date: r.get(37)?,
            batch_no: r.get(38)?,
            order_rate: r.get(39)?,
            prev_order_rate: r.get(40)?,
            final_cnt: r.get(41)?,
            gsm_unit: r.get(42)?,
            challan_no: r.get(43)?,
            challan_date: r.get(44)?,
            packets_json: r.get(45)?,
            processes: Vec::new(),
        })
    })?;

    let mut jobs = Vec::new();
    for item in rows {
        let mut job = item?;
        if let Some(id) = job.id {
            job.processes = load_processes(conn, id)?;
        }
        jobs.push(job);
    }
    Ok(jobs)
}

pub fn list_clients(conn: &Connection) -> Result<Vec<String>> {
    let mut stmt = conn.prepare(
        "SELECT DISTINCT c.party_name
         FROM job_orders j
         INNER JOIN clients c ON c.id = j.client_id
         WHERE TRIM(c.party_name) != ''
         ORDER BY c.party_name ASC",
    )?;
    let rows = stmt.query_map([], |r| r.get(0))?;
    let mut clients = Vec::new();
    for item in rows {
        clients.push(item?);
    }
    Ok(clients)
}

pub fn update_job_status(
    conn: &Connection,
    id: i64,
    job_status: &str,
    bill_status: &str,
    bill_no: &str,
    bill_date: &str,
    remarks: &str,
    challan_no: &str,
    challan_date: &str,
) -> Result<()> {
    conn.execute(
        "UPDATE job_orders
         SET job_status = ?1, bill_status = ?2, bill_no = ?3, bill_date = ?4, remarks = ?5,
             challan_no = ?6, challan_date = ?7
         WHERE id = ?8",
        params![
            job_status,
            bill_status,
            bill_no,
            bill_date,
            remarks,
            challan_no,
            challan_date,
            id
        ],
    )?;
    Ok(())
}

pub fn update_job(conn: &mut Connection, job: &JobOrder) -> Result<()> {
    let job_id = job
        .id
        .ok_or_else(|| rusqlite::Error::InvalidParameterName("Missing job id".into()))?;
    let tx = conn.transaction()?;
    let client_id = ensure_client(&tx, &job.party_name)?;

    tx.execute(
        "UPDATE job_orders SET
            job_no = ?1, serial_no = ?2, pro_code = ?3, order_date = ?4, month = ?5,
            client_id = ?6, job_name = ?7, color_spec = ?8, sp_color = ?9,
            material_name = ?10, gsm = ?11, paper_rate = ?12, prev_paper_rate = ?13,
            paper_supplier = ?14, req_qty = ?15, sheets = ?16, part = ?17,
            print_qty = ?18, ups = ?19, material_size_lw = ?20, job_size_lw = ?21,
            corrugation_size = ?22, corrugation_gsm = ?23, reel_decal = ?24,
            remarks = ?25, job_status = ?26, bill_status = ?27, bill_no = ?28,
            bill_date = ?29, final_supply = ?30, supply_rate = ?31, prev_supply_rate = ?32,
            stock_printing_place = ?33, stock_opening = ?34, stock_inward = ?35,
            stock_inward_date = ?36, stock_issued_date = ?37,
            batch_no = ?38, order_rate = ?39, prev_order_rate = ?40, final_cnt = ?41,
            gsm_unit = ?42, challan_no = ?43, challan_date = ?44, packets_json = ?45
         WHERE id = ?46",
        params![
            job.job_no.trim(),
            job.serial_no.trim(),
            job.pro_code.trim(),
            job.order_date,
            job.month,
            client_id,
            job.job_name.trim(),
            job.color_spec,
            job.sp_color,
            job.material_name,
            job.gsm,
            job.paper_rate,
            job.prev_paper_rate,
            job.paper_supplier,
            job.req_qty,
            job.sheets,
            job.part,
            job.print_qty,
            job.ups,
            format_canonical_size(&job.material_size_lw),
            format_canonical_size(&job.job_size_lw),
            format_canonical_size(&job.corrugation_size),
            job.corrugation_gsm,
            job.reel_decal,
            job.remarks,
            job.job_status,
            job.bill_status,
            job.bill_no,
            job.bill_date,
            job.final_supply,
            job.supply_rate,
            job.prev_supply_rate,
            job.stock_printing_place.trim(),
            job.stock_opening,
            job.stock_inward,
            job.stock_inward_date,
            job.stock_issued_date,
            job.batch_no.trim(),
            job.order_rate,
            job.prev_order_rate,
            job.final_cnt,
            if job.gsm_unit.trim().eq_ignore_ascii_case("KG") { "KG" } else { "GSM" },
            job.challan_no.trim(),
            job.challan_date,
            job.packets_json,
            job_id,
        ],
    )?;

    // Replace processes
    tx.execute("DELETE FROM job_processes WHERE job_order_id = ?1", params![job_id])?;
    for p in &job.processes {
        let supplier_id = ensure_supplier(&tx, &p.supplier)?;
        tx.execute(
            "INSERT INTO job_processes (
                job_order_id, process_name, supplier_id, supplier_name,
                size_lw, calc_mode, qty, rate, amount, prev_rate
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                job_id,
                p.process_name,
                supplier_id,
                p.supplier,
                format_canonical_size(&p.size_lw),
                p.calc_mode,
                p.qty,
                p.rate,
                p.amount,
                p.prev_rate,
            ],
        )?;
    }

    // Refresh linked stock ledger entries
    tx.execute("DELETE FROM stock_ledger WHERE job_order_id = ?1", params![job_id])?;
    let printing_place = if !job.stock_printing_place.trim().is_empty() {
        job.stock_printing_place.trim().to_string()
    } else {
        job.processes
            .iter()
            .find(|p| p.process_name.eq_ignore_ascii_case("Offset Printing") && !p.supplier.trim().is_empty())
            .map(|p| p.supplier.trim().to_string())
            .unwrap_or_default()
    };

    if !printing_place.is_empty() && !job.material_name.trim().is_empty() && !job.material_size_lw.trim().is_empty() {
        if job.stock_inward > 0 {
            let inw_date = if job.stock_inward_date.trim().is_empty() {
                job.order_date.as_str()
            } else {
                job.stock_inward_date.as_str()
            };
            let ref_note = format!(
                "Sr. #{} • Job #{} ({})",
                job.serial_no.trim(),
                job.job_no.trim(),
                job.paper_supplier.trim()
            );
            tx.execute(
                "INSERT INTO stock_ledger (
                    job_order_id, printing_place, material_name, size_lw, gsm,
                    entry_type, sheets_in, sheets_out, entry_date, reference_note
                ) VALUES (?1, ?2, ?3, ?4, ?5, 'Purchase / Inward', ?6, 0, ?7, ?8)",
                params![
                    job_id,
                    printing_place,
                    job.material_name.trim(),
                    format_canonical_size(&job.material_size_lw),
                    job.gsm,
                    job.stock_inward,
                    inw_date,
                    ref_note,
                ],
            )?;
        }

        if job.sheets > 0 {
            let iss_date = if job.stock_issued_date.trim().is_empty() {
                job.order_date.as_str()
            } else {
                job.stock_issued_date.as_str()
            };
            let ref_note = format!(
                "Sr. #{} • Job #{} ({})",
                job.serial_no.trim(),
                job.job_no.trim(),
                job.job_name.trim()
            );
            tx.execute(
                "INSERT INTO stock_ledger (
                    job_order_id, printing_place, material_name, size_lw, gsm,
                    entry_type, sheets_in, sheets_out, entry_date, reference_note
                ) VALUES (?1, ?2, ?3, ?4, ?5, 'Issued to Machine', 0, ?6, ?7, ?8)",
                params![
                    job_id,
                    printing_place,
                    job.material_name.trim(),
                    format_canonical_size(&job.material_size_lw),
                    job.gsm,
                    job.sheets,
                    iss_date,
                    ref_note,
                ],
            )?;
        }
    }

    tx.commit()?;
    Ok(())
}

/// Lists all orders falling within an Indian Financial Year (Apr 1 of `fy_start_year` to Mar 31 of `fy_start_year + 1`).
/// Uses `bill_date` when present, otherwise falls back to `order_date`.
pub fn list_jobs_by_fy(
    conn: &Connection,
    fy_start_year: i32,
    bill_status: Option<String>,
    party_filter: Option<String>,
) -> Result<Vec<JobOrder>> {
    let start_date = format!("{:04}-04-01", fy_start_year);
    let end_date = format!("{:04}-03-31", fy_start_year + 1);
    let bs = bill_status.unwrap_or_else(|| "ALL".to_string());
    let q = party_filter.unwrap_or_default().trim().to_lowercase();
    let like_pattern = format!("%{}%", q);

    let mut stmt = conn.prepare(
        "SELECT
            j.id, j.job_no, j.order_date, j.month, j.serial_no, j.pro_code,
            j.req_qty, c.party_name, j.job_name, j.color_spec, j.sp_color,
            j.material_name, j.gsm, j.paper_rate, j.prev_paper_rate, j.paper_supplier,
            j.sheets, j.part, j.print_qty, j.ups, j.material_size_lw, j.job_size_lw,
            j.corrugation_size, j.corrugation_gsm, j.reel_decal, j.remarks,
            j.job_status, j.bill_status, j.bill_no, j.bill_date,
            j.final_supply, j.supply_rate, j.prev_supply_rate,
            COALESCE(j.stock_printing_place, ''), COALESCE(j.stock_opening, 0),
            COALESCE(j.stock_inward, 0), COALESCE(j.stock_inward_date, ''),
            COALESCE(j.stock_issued_date, ''),
            COALESCE(j.batch_no, ''), COALESCE(j.order_rate, 0), COALESCE(j.prev_order_rate, ''),
            j.final_cnt,
            COALESCE(NULLIF(j.gsm_unit, ''), 'GSM'),
            COALESCE(j.challan_no, ''),
            COALESCE(j.challan_date, ''),
            COALESCE(j.packets_json, '')
         FROM job_orders j
         INNER JOIN clients c ON c.id = j.client_id
         WHERE COALESCE(NULLIF(j.bill_date, ''), j.order_date) >= ?1
           AND COALESCE(NULLIF(j.bill_date, ''), j.order_date) <= ?2
           AND (?3 = 'ALL' OR j.bill_status = ?3)
           AND (?4 = '' OR LOWER(c.party_name) LIKE ?5 OR LOWER(j.bill_no) LIKE ?5)
         ORDER BY COALESCE(NULLIF(j.bill_date, ''), j.order_date) DESC, j.id DESC",
    )?;

    let rows = stmt.query_map(params![start_date, end_date, bs, q, like_pattern], |r| {
        Ok(JobOrder {
            id: Some(r.get(0)?),
            job_no: r.get(1)?,
            order_date: r.get(2)?,
            month: r.get(3)?,
            serial_no: r.get(4)?,
            pro_code: r.get(5)?,
            req_qty: r.get(6)?,
            party_name: r.get(7)?,
            job_name: r.get(8)?,
            color_spec: r.get(9)?,
            sp_color: r.get(10)?,
            material_name: r.get(11)?,
            gsm: r.get(12)?,
            paper_rate: r.get(13)?,
            prev_paper_rate: r.get(14)?,
            paper_supplier: r.get(15)?,
            sheets: r.get(16)?,
            part: r.get(17)?,
            print_qty: r.get(18)?,
            ups: r.get(19)?,
            material_size_lw: r.get(20)?,
            job_size_lw: r.get(21)?,
            corrugation_size: r.get(22)?,
            corrugation_gsm: r.get(23)?,
            reel_decal: r.get(24)?,
            remarks: r.get(25)?,
            job_status: r.get(26)?,
            bill_status: r.get(27)?,
            bill_no: r.get(28)?,
            bill_date: r.get(29)?,
            final_supply: r.get(30)?,
            supply_rate: r.get(31)?,
            prev_supply_rate: r.get(32)?,
            stock_printing_place: r.get(33)?,
            stock_opening: r.get(34)?,
            stock_inward: r.get(35)?,
            stock_inward_date: r.get(36)?,
            stock_issued_date: r.get(37)?,
            batch_no: r.get(38)?,
            order_rate: r.get(39)?,
            prev_order_rate: r.get(40)?,
            final_cnt: r.get(41)?,
            gsm_unit: r.get(42)?,
            challan_no: r.get(43)?,
            challan_date: r.get(44)?,
            packets_json: r.get(45)?,
            processes: Vec::new(),
        })
    })?;

    let mut jobs = Vec::new();
    for item in rows {
        let mut job = item?;
        if let Some(id) = job.id {
            job.processes = load_processes(conn, id)?;
        }
        jobs.push(job);
    }
    Ok(jobs)
}

pub fn delete_job(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM job_orders WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn delete_jobs(conn: &mut Connection, ids: &[i64]) -> Result<usize> {
    let tx = conn.transaction()?;
    let mut deleted = 0usize;
    for id in ids {
        deleted += tx.execute("DELETE FROM job_orders WHERE id = ?1", params![id])?;
    }
    tx.commit()?;
    Ok(deleted)
}

/// Finds the most recent older order matching by:
/// 1. Exact job_no (strongest signal since repeat orders share job_no)
/// 2. Exact pro_code (product code)
/// 3. Party Name + Job Name
pub fn find_previous_job(
    conn: &Connection,
    job_no: &str,
    pro_code: &str,
    party_name: &str,
    job_name: &str,
    before_date: &str,
) -> Result<Option<JobOrder>> {
    let jno = job_no.trim().to_lowercase();
    let pcode = pro_code.trim().to_lowercase();
    let party = party_name.trim().to_lowercase();
    let jname = job_name.trim().to_lowercase();
    let date_cutoff = if before_date.trim().is_empty() {
        "9999-12-31"
    } else {
        before_date.trim()
    };

    // 1. Match by Job No.
    if !jno.is_empty() {
        let id: Option<i64> = conn
            .query_row(
                "SELECT id FROM job_orders
                 WHERE LOWER(job_no) = ?1 AND order_date <= ?2
                 ORDER BY order_date DESC, id DESC
                 LIMIT 1",
                params![jno, date_cutoff],
                |r| r.get(0),
            )
            .optional()?;
        if let Some(job_id) = id {
            return load_job_by_id(conn, job_id);
        }
    }

    // 2. Match by Product Code
    if !pcode.is_empty() {
        let id: Option<i64> = conn
            .query_row(
                "SELECT id FROM job_orders
                 WHERE LOWER(pro_code) = ?1 AND order_date <= ?2
                 ORDER BY order_date DESC, id DESC
                 LIMIT 1",
                params![pcode, date_cutoff],
                |r| r.get(0),
            )
            .optional()?;
        if let Some(job_id) = id {
            return load_job_by_id(conn, job_id);
        }
    }

    // 3. Match by Party Name (+ optional Job Name)
    if !party.is_empty() {
        let jname_like = format!("%{}%", jname);
        let id: Option<i64> = conn
            .query_row(
                "SELECT j.id
                 FROM job_orders j
                 INNER JOIN clients c ON c.id = j.client_id
                 WHERE LOWER(c.party_name) = ?1
                   AND (?2 = '' OR LOWER(j.job_name) LIKE ?3)
                   AND j.order_date <= ?4
                 ORDER BY j.order_date DESC, j.id DESC
                 LIMIT 1",
                params![party, jname, jname_like, date_cutoff],
                |r| r.get(0),
            )
            .optional()?;
        if let Some(job_id) = id {
            return load_job_by_id(conn, job_id);
        }
    }

    Ok(None)
}

pub fn get_next_numbers(conn: &Connection) -> Result<NextNumbers> {
    let max_job: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(CAST(job_no AS INTEGER)), 458) FROM job_orders",
            [],
            |r| r.get(0),
        )
        .unwrap_or(458);
    let max_serial: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(CAST(serial_no AS INTEGER)), 6079) FROM job_orders",
            [],
            |r| r.get(0),
        )
        .unwrap_or(6079);

    Ok(NextNumbers {
        next_job_no: (max_job + 1).to_string(),
        next_serial_no: (max_serial + 1).to_string(),
    })
}

pub fn import_jobs(conn: &mut Connection, jobs: &[JobOrder]) -> Result<ImportResult> {
    let mut imported = 0usize;
    let mut skipped = 0usize;

    for job in jobs {
        let serial = job.serial_no.trim();
        if serial.is_empty() {
            skipped += 1;
            continue;
        }
        let exists: i64 = conn.query_row(
            "SELECT COUNT(*) FROM job_orders WHERE serial_no = ?1",
            params![serial],
            |r| r.get(0),
        )?;
        if exists > 0 {
            skipped += 1;
            continue;
        }
        create_job(conn, job)?;
        imported += 1;
    }

    Ok(ImportResult { imported, skipped })
}

fn norm_size(s: &str) -> String {
    s.to_lowercase()
        .replace('×', "x")
        .chars()
        .filter(|c| !c.is_whitespace())
        .collect()
}

fn format_canonical_size(s: &str) -> String {
    let cleaned = s.trim().replace('×', "x").replace('X', "x");
    let parts: Vec<&str> = cleaned.split('x').map(|p| p.trim()).collect();
    if parts.len() == 2 {
        match (parts[0].is_empty(), parts[1].is_empty()) {
            (false, false) => format!("{} x {}", parts[0], parts[1]),
            (false, true) => parts[0].to_string(),
            (true, false) => parts[1].to_string(),
            (true, true) => String::new(),
        }
    } else {
        cleaned
    }
}

pub fn get_stock_balance(
    conn: &Connection,
    printing_place: &str,
    material_name: &str,
    size_lw: &str,
    gsm: i64,
) -> Result<i64> {
    let p = printing_place.trim().to_lowercase();
    let m = material_name.trim().to_lowercase();
    let sz = norm_size(size_lw);
    if p.is_empty() || m.is_empty() || sz.is_empty() {
        return Ok(0);
    }

    let mut stmt = conn.prepare(
        "SELECT size_lw, sheets_in, sheets_out
         FROM stock_ledger
         WHERE LOWER(TRIM(printing_place)) = ?1
           AND LOWER(TRIM(material_name)) = ?2
           AND gsm = ?3",
    )?;
    let rows = stmt.query_map(params![p, m, gsm], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?, r.get::<_, i64>(2)?))
    })?;

    let mut balance = 0i64;
    for item in rows {
        let (row_size, s_in, s_out) = item?;
        if norm_size(&row_size) == sz {
            balance += s_in - s_out;
        }
    }
    Ok(balance)
}

pub fn list_stock_buckets(
    conn: &Connection,
    printing_place: Option<String>,
    size_lw: Option<String>,
    gsm: Option<i64>,
    search: Option<String>,
) -> Result<Vec<StockBucket>> {
    let mut stmt = conn.prepare(
        "SELECT id, job_order_id, printing_place, material_name, size_lw, gsm,
                entry_type, sheets_in, sheets_out, entry_date, reference_note
         FROM stock_ledger
         ORDER BY entry_date ASC, id ASC",
    )?;

    let rows = stmt.query_map([], |r| {
        Ok(StockEntry {
            id: Some(r.get(0)?),
            job_order_id: r.get(1)?,
            printing_place: r.get(2)?,
            material_name: r.get(3)?,
            size_lw: r.get(4)?,
            gsm: r.get(5)?,
            entry_type: r.get(6)?,
            sheets_in: r.get(7)?,
            sheets_out: r.get(8)?,
            entry_date: r.get(9)?,
            reference_note: r.get(10)?,
        })
    })?;

    let mut buckets: BTreeMap<String, StockBucket> = BTreeMap::new();
    for item in rows {
        let mut entry = item?;
        entry.size_lw = format_canonical_size(&entry.size_lw);
        let key = format!(
            "{}|{}|{}|{}",
            entry.printing_place.trim().to_lowercase(),
            entry.material_name.trim().to_lowercase(),
            norm_size(&entry.size_lw),
            entry.gsm
        );
        let bucket = buckets.entry(key.clone()).or_insert_with(|| StockBucket {
            key,
            printing_place: entry.printing_place.trim().to_string(),
            material_name: entry.material_name.trim().to_string(),
            size_lw: entry.size_lw.clone(),
            gsm: entry.gsm,
            opening: 0,
            inward: 0,
            issued: 0,
            closing: 0,
            last_used_job: None,
            entries: Vec::new(),
        });

        if entry.entry_type.eq_ignore_ascii_case("Opening Stock") {
            bucket.opening += entry.sheets_in;
        } else {
            bucket.inward += entry.sheets_in;
        }
        bucket.issued += entry.sheets_out;
        bucket.closing = bucket.opening + bucket.inward - bucket.issued;

        // Track the most recent job where this stock was issued (rows are ordered ASC by date, id)
        if entry.sheets_out > 0 {
            if let Some(jid) = entry.job_order_id {
                if let Ok(Some((serial_no, job_no, party_name, job_name))) = conn
                    .query_row(
                        "SELECT j.serial_no, j.job_no, c.party_name, j.job_name
                         FROM job_orders j
                         INNER JOIN clients c ON c.id = j.client_id
                         WHERE j.id = ?1",
                        params![jid],
                        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
                    )
                    .optional()
                {
                    bucket.last_used_job = Some(StockLastUsedJob {
                        job_id: jid,
                        serial_no,
                        job_no,
                        party_name,
                        job_name,
                        used_date: entry.entry_date.clone(),
                        sheets_used: entry.sheets_out,
                    });
                }
            }
        }

        bucket.entries.push(entry);
    }

    let fp = printing_place.unwrap_or_else(|| "ALL".to_string());
    let fsz = size_lw.unwrap_or_else(|| "ALL".to_string());
    let q = search.unwrap_or_default().trim().to_lowercase();

    let result = buckets
        .into_values()
        .filter(|b| {
            let ok_p = fp == "ALL" || b.printing_place.eq_ignore_ascii_case(&fp);
            let ok_s = fsz == "ALL" || norm_size(&b.size_lw) == norm_size(&fsz);
            let ok_g = gsm.map(|g| b.gsm == g).unwrap_or(true);
            let ok_q = q.is_empty()
                || b.material_name.to_lowercase().contains(&q)
                || b.printing_place.to_lowercase().contains(&q);
            ok_p && ok_s && ok_g && ok_q
        })
        .collect();

    Ok(result)
}

pub fn add_stock_entry(conn: &Connection, entry: &StockEntry) -> Result<i64> {
    let canonical_size = format_canonical_size(&entry.size_lw);
    conn.execute(
        "INSERT INTO stock_ledger (
            job_order_id, printing_place, material_name, size_lw, gsm,
            entry_type, sheets_in, sheets_out, entry_date, reference_note
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            entry.job_order_id,
            entry.printing_place.trim(),
            entry.material_name.trim(),
            canonical_size,
            entry.gsm,
            entry.entry_type.trim(),
            entry.sheets_in,
            entry.sheets_out,
            entry.entry_date.trim(),
            entry.reference_note.trim(),
        ],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn update_stock_entry(conn: &Connection, entry: &StockEntry) -> Result<()> {
    let id = entry
        .id
        .ok_or_else(|| rusqlite::Error::InvalidParameterName("Missing stock entry id".into()))?;
    let canonical_size = format_canonical_size(&entry.size_lw);
    conn.execute(
        "UPDATE stock_ledger SET
            printing_place = ?1,
            material_name = ?2,
            size_lw = ?3,
            gsm = ?4,
            entry_type = ?5,
            sheets_in = ?6,
            sheets_out = ?7,
            entry_date = ?8,
            reference_note = ?9
         WHERE id = ?10",
        params![
            entry.printing_place.trim(),
            entry.material_name.trim(),
            canonical_size,
            entry.gsm,
            entry.entry_type.trim(),
            entry.sheets_in,
            entry.sheets_out,
            entry.entry_date.trim(),
            entry.reference_note.trim(),
            id,
        ],
    )?;
    Ok(())
}

pub fn delete_stock_entry(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM stock_ledger WHERE id = ?1", params![id])?;
    Ok(())
}

fn query_distinct_strings(conn: &Connection, sql: &str) -> Result<Vec<String>> {
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], |r| r.get::<_, String>(0))?;
    let mut out: Vec<String> = Vec::new();
    for item in rows {
        let val = item?.trim().to_string();
        if !val.is_empty() && !out.iter().any(|x: &String| x.eq_ignore_ascii_case(&val)) {
            out.push(val);
        }
    }
    Ok(out)
}

fn normalize_process_key(name: &str) -> String {
    let lower = name.trim().to_lowercase();
    if lower.contains("lamination") {
        "lamination".to_string()
    } else {
        lower
    }
}

pub fn get_form_suggestions(conn: &Connection) -> Result<FormSuggestions> {
    let mut by_proc: BTreeMap<String, Vec<String>> = BTreeMap::new();
    {
        let mut stmt = conn.prepare(
            "SELECT DISTINCT process_name, supplier_name
             FROM job_processes
             WHERE TRIM(process_name) != '' AND TRIM(supplier_name) != ''
             ORDER BY supplier_name ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
        })?;
        for item in rows {
            let (pname, sname) = item?;
            let key = normalize_process_key(&pname);
            let trimmed = sname.trim().to_string();
            if !trimmed.is_empty() {
                let list = by_proc.entry(key).or_default();
                if !list.iter().any(|x: &String| x.eq_ignore_ascii_case(&trimmed)) {
                    list.push(trimmed);
                }
            }
        }
    }

    Ok(FormSuggestions {
        parties: query_distinct_strings(
            conn,
            "SELECT DISTINCT c.party_name
             FROM job_orders j
             INNER JOIN clients c ON c.id = j.client_id
             WHERE TRIM(c.party_name) != ''
             ORDER BY c.party_name ASC",
        )?,
        job_names: query_distinct_strings(
            conn,
            "SELECT DISTINCT job_name FROM job_orders WHERE TRIM(job_name) != '' ORDER BY job_name ASC",
        )?,
        colors: query_distinct_strings(
            conn,
            "SELECT DISTINCT color_spec FROM job_orders WHERE TRIM(color_spec) != '' ORDER BY color_spec ASC",
        )?,
        special_colors: query_distinct_strings(
            conn,
            "SELECT DISTINCT sp_color FROM job_orders WHERE TRIM(sp_color) != '' ORDER BY sp_color ASC",
        )?,
        materials: query_distinct_strings(
            conn,
            "SELECT DISTINCT material_name FROM job_orders WHERE TRIM(material_name) != '' ORDER BY material_name ASC",
        )?,
        paper_suppliers: query_distinct_strings(
            conn,
            "SELECT DISTINCT paper_supplier FROM job_orders WHERE TRIM(paper_supplier) != '' ORDER BY paper_supplier ASC",
        )?,
        process_suppliers: query_distinct_strings(
            conn,
            "SELECT DISTINCT supplier_name FROM job_processes WHERE TRIM(supplier_name) != '' ORDER BY supplier_name ASC",
        )?,
        process_suppliers_by_name: by_proc,
        printing_places: query_distinct_strings(
            conn,
            "SELECT DISTINCT place FROM (
                SELECT printing_place AS place FROM stock_ledger
                UNION
                SELECT stock_printing_place AS place FROM job_orders
                UNION
                SELECT supplier_name AS place FROM job_processes WHERE LOWER(process_name) = 'offset printing'
             ) WHERE TRIM(place) != '' ORDER BY place ASC",
        )?,
        material_sizes: query_distinct_strings(
            conn,
            "SELECT DISTINCT material_size_lw FROM job_orders WHERE TRIM(material_size_lw) != '' ORDER BY material_size_lw ASC",
        )?,
        job_sizes: query_distinct_strings(
            conn,
            "SELECT DISTINCT job_size_lw FROM job_orders WHERE TRIM(job_size_lw) != '' ORDER BY job_size_lw ASC",
        )?,
        custom_processes: query_distinct_strings(
            conn,
            "SELECT DISTINCT process_name FROM job_processes
             WHERE TRIM(process_name) != ''
               AND LOWER(process_name) NOT IN (
                 'ctp plate', 'offset printing', 'matt lamination', 'matt thermal lamination',
                 'gloss lamination', 'gloss thermal lamination', 'blister coating',
                 'corrugation pasting', 'die cutting / punching', 'folder gluer / side pasting', 'freight'
               )
             ORDER BY process_name ASC",
        )?,
    })
}

fn seed_sample_data(conn: &Connection) -> Result<()> {
    // Seed two orders for the same recurring job (Job No. 458, Pro Code 304)
    // with distinct unique Serial Numbers (5910 on 10/08/26 and 6079 on 25/11/26)
    let client_id = ensure_client(conn, "Royal Kitchenwares LLP")?;

    conn.execute(
        "INSERT INTO job_orders (
            job_no, serial_no, pro_code, order_date, month, client_id, job_name,
            color_spec, sp_color, material_name, gsm, paper_rate, prev_paper_rate,
            paper_supplier, req_qty, sheets, part, print_qty, ups,
            material_size_lw, job_size_lw, job_status, bill_status, bill_no,
            final_supply, supply_rate, prev_supply_rate
        ) VALUES (
            '458', '5910', '304', '2026-08-10', '08/2026', ?1, 'Plain Slicer Box',
            '4 Color (CMYK)', '', 'SBS (Solid Bleached Sulfate)', 350, 77.50, '75.00 (02/03/26)',
            'JK@Yashvi', 20000, 5000, 2, 10000, 2,
            '22 x 28', '14 x 22', 'Completed', 'Billed', 'INV-2026-612',
            19950, 5.70, '5.50 (02/03/26)'
        )",
        params![client_id],
    )?;
    let older_id = conn.last_insert_rowid();

    let older_procs = [
        ("CTP Plate", "Avision", "14 x 22", "unit", Some(4.0), Some(350.0), 1400.0, ""),
        ("Offset Printing", "Uline Multi print", "14 x 22", "unit", Some(4.0), Some(1400.0), 5600.0, ""),
        ("Matt Lamination", "Amrut Lamination", "12.50x21.75", "sqin", Some(9950.0), Some(0.40), 10820.63, ""),
        ("Die Cutting / Punching", "Laxmi Punching", "", "unit", Some(9950.0), Some(0.35), 3482.50, ""),
        ("Folder Gluer / Side Pasting", "Shri Harsidhdhi", "", "per1000", Some(9950.0), Some(140.0), 1393.0, ""),
    ];
    for (name, sup, size, mode, qty, rate, amt, prev) in older_procs {
        let sup_id = ensure_supplier(conn, sup)?;
        conn.execute(
            "INSERT INTO job_processes (job_order_id, process_name, supplier_id, supplier_name, size_lw, calc_mode, qty, rate, amount, prev_rate)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![older_id, name, sup_id, sup, size, mode, qty, rate, amt, prev],
        )?;
    }

    conn.execute(
        "INSERT INTO job_orders (
            job_no, serial_no, pro_code, order_date, month, client_id, job_name,
            color_spec, sp_color, material_name, gsm, paper_rate, prev_paper_rate,
            paper_supplier, req_qty, sheets, part, print_qty, ups,
            material_size_lw, job_size_lw, job_status, bill_status, bill_no,
            final_supply, supply_rate, prev_supply_rate
        ) VALUES (
            '458', '6079', '304', '2026-11-25', '11/2026', ?1, 'Plain Slicer Box',
            '4 Color (CMYK)', '', 'SBS (Solid Bleached Sulfate)', 350, 81.50, '77.50 (10/08/26)',
            'JK@Yashvi', 20000, 5000, 2, 10000, 2,
            '22 x 28', '14 x 22', 'In Progress', 'Bill Pending', '',
            19900, 5.70, '5.70 (10/08/26)'
        )",
        params![client_id],
    )?;
    let newer_id = conn.last_insert_rowid();

    let newer_procs = [
        ("CTP Plate", "Avision", "14 x 22", "unit", None, None, 0.0, "350 (10/08/26)"),
        ("Offset Printing", "Uline Multi print", "14 x 22", "unit", Some(4.0), Some(1400.0), 5600.0, "1400 (10/08/26)"),
        ("Matt Lamination", "Amrut Lamination", "12.50x21.75", "sqin", Some(9950.0), Some(0.40), 10820.63, "0.40 (10/08/26)"),
        ("Matt Thermal Lamination", "", "14 x 22", "unit", None, None, 0.0, ""),
        ("Blister Coating", "", "14 x 22", "unit", None, None, 0.0, ""),
        ("Corrugation Pasting", "", "14 x 22", "unit", None, None, 0.0, ""),
        ("Die Cutting / Punching", "Laxmi Punching", "", "unit", Some(9950.0), Some(0.35), 3482.50, "0.35 (10/08/26)"),
        ("Folder Gluer / Side Pasting", "Shri Harsidhdhi", "", "per1000", Some(9950.0), Some(140.0), 1393.0, "0.14 (10/08/26)"),
    ];
    for (name, sup, size, mode, qty, rate, amt, prev) in newer_procs {
        let sup_id = ensure_supplier(conn, sup)?;
        conn.execute(
            "INSERT INTO job_processes (job_order_id, process_name, supplier_id, supplier_name, size_lw, calc_mode, qty, rate, amount, prev_rate)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![newer_id, name, sup_id, sup, size, mode, qty, rate, amt, prev],
        )?;
    }

    // Seed stock ledger entries for Uline Multi print (matching PDF Job #458)
    conn.execute(
        "UPDATE job_orders
         SET stock_printing_place = 'Uline Multi print',
             stock_opening = 0,
             stock_inward = 5000,
             stock_inward_date = '2026-11-25',
             stock_issued_date = '2026-11-28'
         WHERE id = ?1",
        params![newer_id],
    )?;
    conn.execute(
        "INSERT INTO stock_ledger (job_order_id, printing_place, material_name, size_lw, gsm, entry_type, sheets_in, sheets_out, entry_date, reference_note)
         VALUES (?1, 'Uline Multi print', 'SBS (Solid Bleached Sulfate)', '22 x 28', 350, 'Purchase / Inward', 5000, 0, '2026-11-25', 'Sr. #6079 • Job #458 (JK@Yashvi)')",
        params![newer_id],
    )?;
    conn.execute(
        "INSERT INTO stock_ledger (job_order_id, printing_place, material_name, size_lw, gsm, entry_type, sheets_in, sheets_out, entry_date, reference_note)
         VALUES (?1, 'Uline Multi print', 'SBS (Solid Bleached Sulfate)', '22 x 28', 350, 'Issued to Machine', 0, 5000, '2026-11-28', 'Sr. #6079 • Job #458 (Plain Slicer Box)')",
        params![newer_id],
    )?;

    Ok(())
}
