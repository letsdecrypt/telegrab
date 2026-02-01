import './App.css'
import {graphql} from "relay-runtime";
import {useLazyLoadQuery, useMutation} from "react-relay";
import type {AppGalleryQuery} from "./__generated__/AppGalleryQuery.graphql.ts";
import {last} from "es-toolkit";
import type {AppCoverMutation} from "./__generated__/AppCoverMutation.graphql.ts";

export interface IPic {
    url: string;
    seq: number;
}

export type LocalPic = {
    seq: string;
    ext: string;
};

function generateDocPath(album: { url: string }) {
    const pp = album.url.split("/");
    return last(pp)
}

function padPageNumber(pageNum: number, totalPages: number): string {
    // 步骤1：参数合法性校验（转为数字，过滤非正整数）
    const num = Number(pageNum);
    const total = Number(totalPages);
    if (isNaN(num) || num < 0 || !Number.isInteger(num)) {
        throw new Error("页码必须是非负整数");
    }
    if (isNaN(total) || total < 0 || !Number.isInteger(total)) {
        throw new Error("总页数必须是非负整数");
    }

    // 步骤2：确定补零的目标位数（至少3位，或总页数的位数）
    const totalDigits = total.toString().length;
    const targetDigits = Math.max(totalDigits, 3);

    // 步骤3：左侧补零到目标位数
    return num.toString().padStart(targetDigits, "0");
}

export function generatePicUrl(pic: IPic, total: number): LocalPic {
    const parsedUrl = new URL(pic.url);
    const pathname = parsedUrl.pathname;
    const fileName = pathname.split("/").pop();
    const seq = padPageNumber(pic.seq, total);
    if (!fileName) {
        return {
            seq,
            ext: "",
        };
    }
    const pureFileName = fileName.split(/[?#]/)[0];
    const extMatch = pureFileName.match(/\.([^.]+)$/); // 单扩展名
    // const extMatch = pureFileName.match(/\.([^/]+)$/); // 复合扩展名
    const ext = extMatch ? extMatch[1] : "";
    return {
        seq,
        ext,
    };
}

const GalleryQuery = graphql`
    query AppGalleryQuery{
        albums(first: 10){
            totalCount
            pageInfo {
                startCursor
                endCursor
                hasNextPage
                hasPreviousPage
            }
            edges {
                cursor
                node {
                    id
                    docId
                    pageTitle
                    pageDate
                    status
                    count
                    url
                    images(first: 1){
                        totalCount,
                        pageInfo {
                            hasNextPage
                            hasPreviousPage
                            startCursor
                            endCursor
                        }
                        nodes {
                            id
                            docId
                            picId
                            status
                            seq
                            url
                        }
                    }
                }
            }
        }
    }
`
const CoverMutation = graphql`
    mutation AppCoverMutation($input:EnqueueTaskInput!) {
        enqueueTask(input: $input){
            task {
                id
                innerId
                status
                startedAt
                taskType
            }
        }
    }
`

function App() {
    const data = useLazyLoadQuery<AppGalleryQuery>(
        GalleryQuery,
        {},
    );
    const [commitMutation] = useMutation<AppCoverMutation>(CoverMutation);
    const albums = data.albums;
    return (
        <>
            <div>total:{albums.totalCount}</div>
            <div>start:{albums.pageInfo.startCursor}</div>
            <div>end:{albums.pageInfo.endCursor}</div>
            <div>hasPrev:{albums.pageInfo.hasPreviousPage ? "Yes" : "No"}</div>
            <div>hasNext:{albums.pageInfo.hasNextPage ? "Yes" : "No"}</div>
            <div>pages</div>
            {albums.edges.map(edge => <div key={edge.cursor}>
                <h2>Album:{edge.node.pageTitle}<small>({edge.node.images.totalCount})</small></h2>
                <div>{edge.node.images.nodes.map(pic => {
                    if (pic.status === 0) {
                        return <button key={pic.id} onClick={() => {
                            commitMutation({
                                variables: {
                                    input: {id: pic.id}
                                }
                            })
                        }}>Download Cover</button>
                    }
                    const localPic = generatePicUrl(pic, edge.node.images.totalCount);
                    const docPath = generateDocPath(edge.node);
                    return <div key={pic.id}>
                        <img
                            key={pic.seq}
                            className="w-ful -max-w-full h-auto"
                            loading="lazy"
                            src={`/resource/pic/${docPath}/${localPic.seq}.${localPic.ext}`}
                            alt={pic.seq.toString()}
                        />
                    </div>
                })}</div>
            </div>)}
        </>
    )
}

export default App
