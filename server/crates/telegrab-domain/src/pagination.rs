//! Pure sorting and pagination helpers.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SortColumn {
    Id,
    Url,
    PageTitle,
    Title,
    Status,
    PageCount,
    PageDate,
    CreatedAt,
    UpdatedAt,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SortDirection {
    Asc,
    Desc,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SortSpec {
    pub column: SortColumn,
    pub direction: SortDirection,
}

impl SortSpec {
    pub fn sql_column(&self) -> &'static str {
        match self.column {
            SortColumn::Id => "album.id",
            SortColumn::Url => "album.url",
            SortColumn::PageTitle => "album.page_title",
            SortColumn::Title => "album.title",
            SortColumn::Status => "album.status",
            SortColumn::PageCount => "album.page_count",
            SortColumn::PageDate => "album.page_date",
            SortColumn::CreatedAt => "album.created_at",
            SortColumn::UpdatedAt => "album.updated_at",
        }
    }

    pub fn sql_direction(&self) -> &'static str {
        match self.direction {
            SortDirection::Asc => "ASC",
            SortDirection::Desc => "DESC",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PageWindow {
    pub limit: i64,
    pub offset: i64,
}

/// Normalize offset pagination input into limit/offset.
pub fn normalize_pagination(page: i32, page_size: i32) -> PageWindow {
    let page = page.max(1);
    let page_size = page_size.clamp(1, 100);
    let offset = (page - 1) as i64 * page_size as i64;
    PageWindow {
        limit: page_size as i64,
        offset,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_pagination() {
        assert_eq!(
            normalize_pagination(0, 1000),
            PageWindow {
                limit: 100,
                offset: 0
            }
        );
        assert_eq!(
            normalize_pagination(2, 20),
            PageWindow {
                limit: 20,
                offset: 20
            }
        );
    }

    #[test]
    fn maps_sort_spec_to_sql_identifiers() {
        assert_eq!(
            SortSpec {
                column: SortColumn::PageDate,
                direction: SortDirection::Desc
            }
            .sql_column(),
            "album.page_date"
        );
        let spec = SortSpec {
            column: SortColumn::Title,
            direction: SortDirection::Asc,
        };
        assert_eq!(spec.sql_column(), "album.title");
        assert_eq!(spec.sql_direction(), "ASC");
    }
}
