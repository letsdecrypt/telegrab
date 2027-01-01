//! HTTP fetch tests for transparent response decompression (gzip/br/deflate/zstd).

use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::mpsc;
use telegrab_fx::fetch::HttpClientManager;

const PLAIN_IMAGE: &[u8] = b"fake png bytes for gzip test";
const IMG_GZIP: &[u8] = &[
    31, 139, 8, 0, 0, 0, 0, 0, 0, 3, 75, 75, 204, 78, 85, 40, 200, 75, 87, 72, 170, 44, 73, 45,
    86, 72, 203, 47, 82, 72, 175, 202, 44, 80, 40, 73, 45, 46, 1, 0, 89, 233, 65, 227, 28, 0, 0, 0,
];
const IMG_BR: &[u8] = &[
    139, 13, 128, 102, 97, 107, 101, 32, 112, 110, 103, 32, 98, 121, 116, 101, 115, 32, 102, 111,
    114, 32, 103, 122, 105, 112, 32, 116, 101, 115, 116, 3,
];
const IMG_DEFLATE: &[u8] = &[
    120, 156, 75, 75, 204, 78, 85, 40, 200, 75, 87, 72, 170, 44, 73, 45, 86, 72, 203, 47, 82, 72,
    175, 202, 44, 80, 40, 73, 45, 46, 1, 0, 148, 105, 10, 101,
];
const IMG_ZSTD: &[u8] = &[
    40, 181, 47, 253, 32, 28, 225, 0, 0, 102, 97, 107, 101, 32, 112, 110, 103, 32, 98, 121, 116,
    101, 115, 32, 102, 111, 114, 32, 103, 122, 105, 112, 32, 116, 101, 115, 116,
];
const HTML_BR: &[u8] = &[
    27, 138, 0, 0, 68, 221, 150, 234, 121, 190, 252, 175, 114, 87, 108, 102, 147, 77, 80, 176, 168,
    58, 57, 131, 128, 236, 47, 57, 22, 69, 16, 120, 75, 49, 183, 177, 47, 109, 9, 18, 107, 102, 68,
    209, 184, 121, 102, 28, 71, 253, 247, 170, 50, 6, 153, 30, 83, 80, 69, 253, 81, 89, 120, 191,
    58, 153, 195, 186, 89, 126, 6, 163, 205, 71, 46, 68, 200, 80, 242, 198, 224, 208, 103, 235, 31,
    247, 218, 203, 197, 7, 52, 1,
];

fn spawn_encoded_server(
    content_type: &'static str,
    content_encoding: &'static str,
    body: &'static [u8],
    path: &str,
) -> (String, mpsc::Receiver<String>, std::thread::JoinHandle<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").expect("bind local test server");
    let addr = listener.local_addr().expect("local address");
    let (tx, rx) = mpsc::channel();
    let handle = std::thread::spawn(move || {
        let (mut stream, _) = listener.accept().expect("accept request");
        let mut buf = [0u8; 4096];
        let n = stream.read(&mut buf).expect("read request");
        let request = String::from_utf8_lossy(&buf[..n]).to_string();
        tx.send(request).expect("send captured request");
        let headers = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: {content_type}\r\nContent-Encoding: {content_encoding}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            body.len()
        );
        stream.write_all(headers.as_bytes()).expect("write headers");
        stream.write_all(body).expect("write body");
        stream.flush().expect("flush response");
    });
    (format!("http://{addr}{path}"), rx, handle)
}

#[tokio::test]
async fn download_file_decompresses_all_supported_encodings() {
    let cases: [(&str, &[u8]); 4] = [
        ("gzip", IMG_GZIP),
        ("br", IMG_BR),
        ("deflate", IMG_DEFLATE),
        ("zstd", IMG_ZSTD),
    ];
    let dir = tempfile::tempdir().expect("temp dir");
    let client = HttpClientManager::new(None);

    for (encoding, compressed) in cases {
        let (url, rx, handle) =
            spawn_encoded_server("image/png", encoding, compressed, "/image.png");
        let save_path = dir.path().join(format!("image-{encoding}.png"));

        let result = client
            .download_file(&url, &save_path)
            .await
            .unwrap_or_else(|e| panic!("{encoding} download failed: {e}"));

        let request = rx.recv().expect("captured request");
        handle.join().expect("server thread");
        let accept_encoding = request
            .lines()
            .find_map(|line| {
                let (name, value) = line.split_once(':')?;
                name.eq_ignore_ascii_case("accept-encoding")
                    .then(|| value.trim().to_ascii_lowercase())
            })
            .unwrap_or_default();
        assert!(
            accept_encoding
                .split(',')
                .any(|v| v.trim().split(';').next() == Some(encoding)),
            "request should advertise {encoding}, got Accept-Encoding: {accept_encoding:?}\n{request}"
        );
        assert_eq!(
            std::fs::read(&save_path).expect("read saved image"),
            PLAIN_IMAGE,
            "{encoding} response should be decompressed"
        );
        assert_eq!(result.size, PLAIN_IMAGE.len() as u64);
    }
}

#[tokio::test]
async fn parse_telegraph_post_decompresses_brotli_html() {
    let (url, _rx, handle) =
        spawn_encoded_server("text/html", "br", HTML_BR, "/compressed-01-01");
    let client = HttpClientManager::new(None);

    let post = client
        .parse_telegraph_post(&url)
        .await
        .expect("parse should succeed");

    handle.join().expect("server thread");
    assert_eq!(post.title, "Compressed Album");
    assert_eq!(post.date.as_deref(), Some("2026-01-01T00:00:00Z"));
    assert_eq!(
        post.image_urls,
        vec!["https://telegra.ph/file/compressed.jpg".to_string()]
    );
}
