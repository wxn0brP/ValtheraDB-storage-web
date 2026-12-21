import { CustomFileCpu } from "@wxn0brp/db-core";
import { CustomAdapterBase } from "@wxn0brp/db-core/base/customAdapter";
import { addIdBulk } from "@wxn0brp/db-core/helpers/addId";
import { resolveCompiledSearch } from "@wxn0brp/db-core/utils/compileQuery";
import { version } from "./version.js";
export class WebStorageActions extends CustomAdapterBase {
    name;
    _storage;
    version = version;
    capabilities = {
        transactions: false,
        indexes: false,
        persistent: true,
    };
    constructor(name, _storage = localStorage) {
        super();
        this.name = name;
        this._storage = _storage;
        this.fileCpu = new CustomFileCpu(this._read.bind(this), this._write.bind(this));
    }
    _getPath(collection) {
        return "vdb_" + this.name + "_" + collection;
    }
    _read(collection) {
        const data = this._storage.getItem(this._getPath(collection));
        return data ? JSON.parse(data) : [];
    }
    _write(collection, data) {
        this._storage.setItem(this._getPath(collection), JSON.stringify(data));
    }
    async ensureCollection(collection) {
        const key = this._getPath(collection);
        if (!this._storage.getItem(key))
            this._storage.setItem(key, JSON.stringify([]));
        return true;
    }
    async issetCollection(collection) {
        return !!this._storage.getItem(this._getPath(collection));
    }
    async getCollections() {
        const keys = [];
        const prefix = "vdb_" + this.name + "_";
        for (let i = 0; i < this._storage.length; i++) {
            const key = this._storage.key(i);
            if (key.startsWith(prefix))
                keys.push(key.replace(prefix, ""));
        }
        return keys;
    }
    async removeCollection(collection) {
        this._storage.removeItem(this._getPath(collection));
        return true;
    }
    async bulkAdd(query) {
        await this.ensureCollection(query.collection);
        await addIdBulk(query, this);
        const data = this._read(query.collection);
        data.push(...query.datas);
        this._write(query.collection, data);
        return query.datas;
    }
    async count(config) {
        const data = this._read(config.collection);
        if (data.length === 0)
            return 0;
        const { search } = config;
        if (!search ||
            (typeof search === "object" && Object.keys(search).length === 0)) {
            return data.length;
        }
        const matches = resolveCompiledSearch(config);
        let count = 0;
        for (const item of data)
            if (matches(item))
                count++;
        return count;
    }
}
