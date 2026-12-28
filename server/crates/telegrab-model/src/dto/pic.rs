use serde::Deserialize;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MutatePicReq {
    pub album_id: i32,
    pub url: String,
    pub seq: i32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PicQuery {
    pub album_id: Option<i32>,
}
