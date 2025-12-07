import path from "path";
import fs from "fs";
import { Options } from "yargs";
import colors from "colors";
import { ProcessStdOut } from "../../index";
import { FileInformation, hashFile, iterateFiles, moveFile, humanMs } from "node-io-core";

export const command = "tidy-repeat [src]";
export const desc = `整理重复文件
方式1: node-io tidy-repeat /dir1 --trash /repeat 
方式2: node-io tidy-repeat /dir1 --trash /repeat --folders /dir2 /dir3 
方式2中 /dir1 里的重复文件会被保留，仅作为参考，只处理 /dir2 和 /dir3 中的相互重复的文件`;


type OptionType = {
  src: string
  trashFolder: string
  checkFolders: string[]
  dryRun: boolean
}
export const builder: { [key in keyof OptionType]: Options } = {
  src: {
    describe: "源目录",
    type: "string",
    requiresArg: true,
  },
  trashFolder: {
    describe: "重复文件存放的目录",
    type: "string",
    requiresArg: true,
    "alias": "trash"
  },
  checkFolders: {
    describe: "可选参数，需要进行处理的目录，多个使用空格分隔",
    type: "array",
    requiresArg: false,
    alias: "folders"
  },
  dryRun: {
    describe: "可选参数, 是否进行试运行",
    type: "boolean",
    alias: "dry"
  }
};

export const handler = async function (opts: OptionType) {
  const print = new ProcessStdOut();
  if (!opts.src || !fs.existsSync(opts.src)) {
    print.writeln(`参数 src 不能为空，且文件夹 ${opts.src} 必须存在`);
    return;
  }
  if (!opts.trashFolder || !fs.existsSync(opts.trashFolder)) {
    print.writeln(`参数 --trash/--trash-folder 不能为空，且文件夹 ${opts.trashFolder} 必须存在`);
    return;
  }

  const tidyOpts = {
    fileHashMap: new Map<string, FileInformation>(),
    dirCount: 0,
    fileCount: 0,
    moveCount: 0,
    dryRun: opts.dryRun
  };
  const start = Date.now();
  if (!opts.checkFolders || opts.checkFolders.length === 0) {
    await tidyFiles([opts.src], opts.trashFolder, tidyOpts);
  } else {
    print.writeln(`计算目录 ${opts.src} 中的文件指纹`);
    for (const file of iterateFiles(opts.src)) {
      if (file.state.isFile()) {
        const hash = (await hashFile(file.fullPath, {}).promise).toString("hex");
        tidyOpts.fileHashMap.set(hash, file);
        tidyOpts.fileCount++;
      }
      if (file.state.isDirectory()) {
        print.writeln(`扫描目录 ${file.fullPath}`, colors.green);
        tidyOpts.dirCount++;
      }
    }
    print.writeln(`目录 ${opts.src} 扫描到 ${tidyOpts.fileCount} 个文件`);
    await tidyFiles(opts.checkFolders, opts.trashFolder, tidyOpts);
  }
  const duration = humanMs(Date.now() - start);
  print.writeln(`耗时 ${duration}, 扫描了 ${tidyOpts.dirCount} 个目录, ${tidyOpts.fileCount} 个文件, ${opts.dryRun ? "检测到" : "清理了"}${tidyOpts.moveCount} 个重复文件`, colors.green);
}

async function tidyFiles(roots: string[], target: string, opts: {
  fileHashMap: Map<string, FileInformation>,
  dirCount: number,
  fileCount: number,
  moveCount: number,
  dryRun: boolean
}) {
  const print = new ProcessStdOut();
  for (const dir of roots) {
    print.writeln(`准备清理 ${dir} 中的重复文件`);
    for (const file of iterateFiles(dir)) {
      if (file.state.isDirectory()) {
        print.writeln(`扫描目录 ${file.fullPath}`, colors.green);
        opts.dirCount++;
      }
      if (!file.state.isFile()) {
        continue;
      }
      opts.fileCount++;
      const hash = (await hashFile(file.fullPath, {}).promise).toString("hex");
      if (opts.fileHashMap.has(hash)) {
        // 文件已经存在，把文件名长的文件移动到 target 目录
        const existFile = opts.fileHashMap.get(hash);
        const trashFile = file.name.length > existFile.name.length ? file : existFile;
        const keepFile = file.name.length > existFile.name.length ? existFile : file;
        const destFile = path.join(target, trashFile.name.includes(`[${hash}]`) ? trashFile.name : `[${hash}] ${trashFile.name}`);
        if (keepFile.fullPath === trashFile.fullPath) {
          print.writeln(`发生异常，文件名重复: ${keepFile.fullPath}, ${trashFile.fullPath}`, colors.red);
          process.exit(1);
        }
        if (!opts.dryRun) {
          moveFile(trashFile.fullPath, destFile);
        }
        print.writeln(`出现重复文件\n\thash ${hash} \n\t保留文件 ${keepFile.fullPath}\n\t删除文件 ${trashFile.fullPath} \n\t备份路径 ${destFile}`, colors.yellow);
        opts.moveCount++;
        opts.fileHashMap.set(hash, keepFile);
      } else {
        opts.fileHashMap.set(hash, file);
      }
    }
  }
}