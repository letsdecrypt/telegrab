//! Download / archive naming rules.

/// Format an image filename with zero-padded page number.
pub fn format_page_filename(page_idx: usize, total_pages: usize, ext: &str) -> String {
    let num_digits = ((total_pages as f64).log10().floor() as usize + 1).max(3);
    format!("{:0width$}.{}", page_idx, ext, width = num_digits)
}

/// Build the CBZ filename (without the `.cbz` suffix) from album metadata.
pub fn build_cbz_filename(
    writer: Option<&str>,
    title: Option<&str>,
    page_title: Option<&str>,
    fallback: &str,
) -> String {
    match (writer, title) {
        (Some(writer), Some(title)) => format!("[{}]{}", writer, title),
        (_, None) if page_title.is_some() => page_title.unwrap_or(fallback).to_string(),
        _ => fallback.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_page_filenames() {
        assert_eq!(format_page_filename(1, 5, "jpg"), "001.jpg");
        assert_eq!(format_page_filename(12, 1234, "png"), "0012.png");
    }

    #[test]
    fn builds_cbz_filenames() {
        assert_eq!(
            build_cbz_filename(Some("W"), Some("T"), Some("P"), "fb"),
            "[W]T"
        );
        assert_eq!(build_cbz_filename(None, None, Some("P"), "fb"), "P");
        assert_eq!(build_cbz_filename(None, None, None, "fb"), "fb");
    }
}
