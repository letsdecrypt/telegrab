/* eslint-disable relay/unused-fields -- shared fragments are consumed in other modules */
import { graphql } from "relay-runtime";

/**
 * Shared Relay fragments. Kept outside component files so that component
 * modules only export components (react-refresh requirement).
 */

export const AlbumFragment = graphql`
  fragment AlbumFragment on Album {
    id
    url
    status
    albumStatus
    pageDate
    pageTitle
    title
    count
    tags {
      id
      name
    }
    images(first: 1) {
      nodes {
        ...AlbumImageFragment
      }
    }
  }
`;

export const AlbumImageFragment = graphql`
  fragment AlbumImageFragment on Image {
    id
    status
    seq
    url
  }
`;
