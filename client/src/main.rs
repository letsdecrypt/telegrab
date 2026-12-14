//! Telegrab desktop client (P0 smoke).
//!
//! gpui-kit window that talks to the telegrab GraphQL API as a pure remote
//! consumer: fetch a random album at startup and show its title. Async
//! loading in the reader comes with the MVP milestone.

use gpui_kit::component::label::Label;
use gpui_kit::base::StyledExt;
use gpui_kit::*;

const API_URL: &str = "http://127.0.0.1:9000/graphql";

#[derive(serde::Deserialize)]
struct RandomAlbumResponse {
    random_album: RandomAlbum,
}

#[derive(serde::Deserialize)]
struct RandomAlbum {
    id: String,
    title: Option<String>,
}

async fn fetch_random_album() -> String {
    let body = serde_json::json!({ "query": "{ randomAlbum { id title } }" });
    match reqwest::Client::new()
        .post(API_URL)
        .json(&body)
        .send()
        .await
    {
        Ok(response) => match response.json::<RandomAlbumResponse>().await {
            Ok(data) => data
                .random_album
                .title
                .unwrap_or_else(|| format!("album #{}", data.random_album.id)),
            Err(error) => format!("decode error: {error}"),
        },
        Err(error) => format!("network error: {error}"),
    }
}

pub struct TelegrabApp {
    title: String,
}

impl Render for TelegrabApp {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
            .v_flex()
            .size_full()
            .items_center()
            .justify_center()
            .gap_2()
            .child(Label::new("Telegrab desktop client (gpui-kit)"))
            .child(Label::new(self.title.as_str()))
    }
}

fn main() {
    // P0: prove the GraphQL consumption path works headlessly before the
    // window opens; a missing server degrades to a friendly error label.
    let title = tokio::runtime::Runtime::new()
        .expect("tokio runtime")
        .block_on(fetch_random_album());

    gpui_kit::application().run(move |cx| {
        gpui_kit::init(cx);

        gpui_kit::open_window(WindowOptions::default(), cx, |_, cx| {
            cx.new(|_| TelegrabApp { title })
        })
        .detach_and_log_err(cx);
    });
}
