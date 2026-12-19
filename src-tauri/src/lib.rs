mod db;

use db::{FormSuggestions, ImportResult, JobOrder, NextNumbers, StockBucket, StockEntry};
use rusqlite::Connection;
use std::sync::Mutex;
use tauri::{Manager, State};

struct AppState {
    db: Mutex<Connection>,
}

#[tauri::command]
fn list_jobs(
    state: State<'_, AppState>,
    search: Option<String>,
    job_status: Option<String>,
    bill_status: Option<String>,
) -> Result<Vec<JobOrder>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_jobs(&conn, search, job_status, bill_status).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_job(state: State<'_, AppState>, id: i64) -> Result<Option<JobOrder>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::load_job_by_id(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
fn create_job(state: State<'_, AppState>, job: JobOrder) -> Result<i64, String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    db::create_job(&mut conn, &job).map_err(|e| e.to_string())
}

#[tauri::command]
fn update_job(state: State<'_, AppState>, job: JobOrder) -> Result<(), String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    db::update_job(&mut conn, &job).map_err(|e| e.to_string())
}

#[tauri::command]
fn update_job_status(
    state: State<'_, AppState>,
    id: i64,
    job_status: String,
    bill_status: String,
    bill_no: String,
    bill_date: String,
    remarks: String,
    challan_no: Option<String>,
    challan_date: Option<String>,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::update_job_status(
        &conn,
        id,
        &job_status,
        &bill_status,
        &bill_no,
        &bill_date,
        &remarks,
        challan_no.as_deref().unwrap_or(""),
        challan_date.as_deref().unwrap_or(""),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn list_jobs_by_fy(
    state: State<'_, AppState>,
    fy_start_year: i32,
    bill_status: Option<String>,
    party_filter: Option<String>,
) -> Result<Vec<JobOrder>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_jobs_by_fy(&conn, fy_start_year, bill_status, party_filter).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_job(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_job(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_jobs(state: State<'_, AppState>, ids: Vec<i64>) -> Result<usize, String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_jobs(&mut conn, &ids).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_clients(state: State<'_, AppState>) -> Result<Vec<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_clients(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn find_previous_job(
    state: State<'_, AppState>,
    job_no: String,
    pro_code: String,
    party_name: String,
    job_name: String,
    before_date: String,
) -> Result<Option<JobOrder>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::find_previous_job(&conn, &job_no, &pro_code, &party_name, &job_name, &before_date)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn get_next_numbers(state: State<'_, AppState>) -> Result<NextNumbers, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::get_next_numbers(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn import_backup(state: State<'_, AppState>, jobs: Vec<JobOrder>) -> Result<ImportResult, String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    db::import_jobs(&mut conn, &jobs).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_stock_balance(
    state: State<'_, AppState>,
    printing_place: String,
    material_name: String,
    size_lw: String,
    gsm: i64,
) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::get_stock_balance(&conn, &printing_place, &material_name, &size_lw, gsm)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn list_stock_buckets(
    state: State<'_, AppState>,
    printing_place: Option<String>,
    size_lw: Option<String>,
    gsm: Option<i64>,
    search: Option<String>,
) -> Result<Vec<StockBucket>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_stock_buckets(&conn, printing_place, size_lw, gsm, search).map_err(|e| e.to_string())
}

#[tauri::command]
fn add_stock_entry(state: State<'_, AppState>, entry: StockEntry) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::add_stock_entry(&conn, &entry).map_err(|e| e.to_string())
}

#[tauri::command]
fn update_stock_entry(state: State<'_, AppState>, entry: StockEntry) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::update_stock_entry(&conn, &entry).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_stock_entry(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_stock_entry(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
fn print_window(window: tauri::WebviewWindow, title: Option<String>) -> Result<(), String> {
    if let Some(t) = title.as_deref() {
        let trimmed = t.trim();
        if !trimmed.is_empty() {
            let _ = window.set_title(trimmed);
        }
    }
    window.print().map_err(|e| e.to_string())
}

#[tauri::command]
fn set_window_title(window: tauri::WebviewWindow, title: String) -> Result<(), String> {
    window.set_title(&title).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_form_suggestions(state: State<'_, AppState>) -> Result<FormSuggestions, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::get_form_suggestions(&conn).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            let db_path = data_dir.join("job_orders.db");
            let conn = db::init_db(&db_path).expect("failed to initialize SQLite database");
            app.manage(AppState {
                db: Mutex::new(conn),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_jobs,
            list_jobs_by_fy,
            get_job,
            create_job,
            update_job,
            update_job_status,
            delete_job,
            delete_jobs,
            list_clients,
            find_previous_job,
            get_next_numbers,
            import_backup,
            get_stock_balance,
            list_stock_buckets,
            add_stock_entry,
            update_stock_entry,
            delete_stock_entry,
            get_form_suggestions,
            print_window,
            set_window_title
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
