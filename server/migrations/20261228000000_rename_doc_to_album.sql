-- Rename doc -> album and doc_id -> album_id across the schema.
-- PostgreSQL keeps FK dependencies via OID when a table is renamed, but
-- column names and constraint/index/sequence names must be renamed explicitly.
ALTER TABLE doc RENAME TO album;

ALTER TABLE pic RENAME COLUMN doc_id TO album_id;
ALTER TABLE cbz RENAME COLUMN doc_id TO album_id;

ALTER TABLE pic RENAME CONSTRAINT pic_doc_id_fkey TO pic_album_id_fkey;
ALTER TABLE cbz RENAME CONSTRAINT cbz_doc_id_fkey TO cbz_album_id_fkey;
ALTER TABLE pic RENAME CONSTRAINT pic_doc_id_url_seq_key TO pic_album_id_url_seq_key;

ALTER TABLE album RENAME CONSTRAINT doc_pkey TO album_pkey;
ALTER TABLE album RENAME CONSTRAINT doc_url_key TO album_url_key;

ALTER SEQUENCE doc_id_seq RENAME TO album_id_seq;
