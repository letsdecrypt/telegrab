import { last } from "es-toolkit";

export interface IPic {
  url: string;
  seq: number;
}

export type LocalPic = {
  seq: string;
  ext: string;
};

export function generateDocPath(album: { url: string }) {
  const pp = album.url.split("/");
  return last(pp);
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
