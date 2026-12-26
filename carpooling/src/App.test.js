import React from "react";
import { render, screen } from "@testing-library/react";
import { optimizeImageUrl } from "./utils/imageUrl";
import API from "./utils/axiosConfig";
import ErrorBoundary from "./component/ErrorBoundary";
import { getOfflineCache, setOfflineCache } from "./utils/offlineCache";
import { enqueueOfflineMutation, getPendingOfflineMutations } from "./utils/offlineSyncQueue";

test("optimizeImageUrl injects Cloudinary WebP/auto-format transforms", () => {
  const input = "https://res.cloudinary.com/demo/image/upload/v123/blog/pic.png";
  expect(optimizeImageUrl(input, 800)).toBe(
    "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_800,c_limit/v123/blog/pic.png"
  );
  expect(optimizeImageUrl("https://example.com/pic.png")).toBe("https://example.com/pic.png");
});

test("API axios instance configures timeout, credentials, and request/idempotency interceptors", async () => {
  expect(API.defaults.timeout).toBe(25000);
  expect(API.defaults.withCredentials).toBe(true);

  const handler = API.interceptors.request.handlers[0].fulfilled;
  const config = await handler({ method: "post", url: "/rides", headers: {} });
  expect(config.headers["X-Request-Id"]).toBeTruthy();
  expect(config.headers["Idempotency-Key"]).toBeTruthy();
});

test("ErrorBoundary catches child crashes and shows recovery UI", () => {
  const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  const Boom = () => {
    throw new Error("Simulated crash");
  };

  render(
    <ErrorBoundary>
      <Boom />
    </ErrorBoundary>
  );

  expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Reload page/i })).toBeInTheDocument();
  consoleSpy.mockRestore();
});

test("offlineCache and offlineSyncQueue persist and retrieve items", async () => {
  await setOfflineCache("popular_routes", [{ from: "Ahmedabad", to: "Surat" }], 60000);
  const cached = await getOfflineCache("popular_routes");
  expect(cached).toEqual([{ from: "Ahmedabad", to: "Surat" }]);

  await enqueueOfflineMutation({ method: "post", url: "/rides/1/book", data: { seats: 1 } });
  const pending = await getPendingOfflineMutations();
  expect(pending.length).toBeGreaterThanOrEqual(1);
});
