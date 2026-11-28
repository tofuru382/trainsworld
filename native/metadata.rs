//! Read-only native save metadata bridge. Protocol: raw track bytes in, little-endian f64 values out.
//! No files, no networking, no mutation of the player's save.
use std::io::{self, Read, Write};
use trainworld_sim::track::wasm::TrackApi;
const MAX: u64 = 32 * 1024 * 1024;
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut bytes = Vec::new();
    io::stdin().lock().take(MAX + 1).read_to_end(&mut bytes)?;
    if bytes.len() as u64 > MAX { return Err("track exceeds native bridge limit".into()); }
    let meta = TrackApi::save_metadata(&bytes);
    let mut out = io::BufWriter::new(io::stdout().lock());
    for x in meta { out.write_all(&x.to_le_bytes())?; }
    out.flush()?;
    Ok(())
}
