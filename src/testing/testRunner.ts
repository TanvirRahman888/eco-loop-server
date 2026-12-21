interface ITestResult {
  name: string;

  passed: boolean;

  duration: number;
}

export class TestRunner {
  private readonly results: ITestResult[] = [];

  // =====================================
  // Execute Individual Test
  // =====================================

  public async run(
    name: string,

    test: () => Promise<void> | void
  ): Promise<void> {
    const startedAt = performance.now();

    try {
      await test();

      const duration = Math.round(
        performance.now() - startedAt
      );

      this.results.push({
        name,
        passed: true,
        duration,
      });

      console.log(
        `✓ PASS: ${name} (${duration}ms)`
      );
    } catch (error: unknown) {
      const duration = Math.round(
        performance.now() - startedAt
      );

      this.results.push({
        name,
        passed: false,
        duration,
      });

      console.error(
        `✗ FAIL: ${name} (${duration}ms)`
      );

      console.error(
        error instanceof Error
          ? error.message
          : "Unknown test error"
      );
    }
  }

  // =====================================
  // Print Final Test Summary
  // =====================================

  public summary(): boolean {
    const total = this.results.length;

    const passed = this.results.filter(
      (result) => result.passed
    ).length;

    const failed = total - passed;

    const duration = this.results.reduce(
      (sum, result) => sum + result.duration,
      0
    );

    console.log(
      "\n====================================="
    );

    console.log("Authentication Test Summary");

    console.log(
      "====================================="
    );

    console.log(`Total tests : ${total}`);

    console.log(`Passed      : ${passed}`);

    console.log(`Failed      : ${failed}`);

    console.log(`Duration    : ${duration}ms`);

    console.log(
      "=====================================\n"
    );

    if (failed > 0 || total === 0) {
      process.exitCode = 1;

      return false;
    }

    return true;
  }
}