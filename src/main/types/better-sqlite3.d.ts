declare module 'better-sqlite3' {
  export interface RunResult {
    changes: number
    lastInsertRowid: number | bigint
  }

  export interface Statement {
    run(...params: unknown[]): RunResult
    get(...params: unknown[]): unknown
    all(...params: unknown[]): unknown[]
    pluck(toggle?: boolean): Statement
    expand(toggle?: boolean): Statement
    safeIntegers(toggle?: boolean): Statement
  }

  export interface Database {
    readonly open: boolean
    readonly readonly: boolean
    readonly inTransaction: boolean
    prepare(sql: string): Statement
    exec(sql: string): this
    pragma(source: string, options?: { simple?: boolean }): unknown
    transaction<Args extends unknown[], Result>(
      fn: (...args: Args) => Result
    ): (...args: Args) => Result
    backup(destination: string): Promise<unknown>
    close(): this
  }

  interface DatabaseConstructor {
    new (
      filename: string,
      options?: { readonly?: boolean; fileMustExist?: boolean; timeout?: number }
    ): Database
    (filename: string, options?: { readonly?: boolean; fileMustExist?: boolean }): Database
  }

  const Database: DatabaseConstructor
  export default Database
}
