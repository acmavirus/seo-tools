/**
 * Website Crawler Service
 * Crawls pages using Axios + Cheerio (no browser overhead)
 */

import axios, { AxiosError } from 'axios';
import * as cheerio from 'cheerio';
import { CrawledPage } from '../types';

interface CrawlerOptions {
  maxPages?: number;
  timeout?: number;
  maxDepth?: number;
  userAgent?: string;
}

export class WebCrawler {
  private visited: Set<string> = new Set();
  private queue: string[] = [];
  private baseUrl: string;
  private baseDomain: string;
  private options: Required<CrawlerOptions>;
  private pages: CrawledPage[] = [];

  constructor(baseUrl: string, options: CrawlerOptions = {}) {
    this.baseUrl = this.normalizeUrl(baseUrl);
    this.baseDomain = new URL(this.baseUrl).hostname;
    this.options = {
      maxPages: options.maxPages || 100,
      timeout: options.timeout || 30000,
      maxDepth: options.maxDepth || 3,
      userAgent: options.userAgent || 'SEO-Audit-Tool/1.0',
    };
    this.queue = [this.baseUrl];
  }

  /**
   * Normalize URL
   */
  private normalizeUrl(url: string): string {
    try {
      const parsed = new URL(url);
      return parsed.href.split('#')[0]; // Remove fragments
    } catch {
      throw new Error(`Invalid URL: ${url}`);
    }
  }

  /**
   * Check if URL belongs to domain
   */
  private isInternalUrl(url: string): boolean {
    try {
      const parsed = new URL(url);
      return parsed.hostname === this.baseDomain;
    } catch {
      return false;
    }
  }

  /**
   * Crawl website
   */
  async crawl(onProgress?: (status: string) => void): Promise<CrawledPage[]> {
    let processed = 0;

    while (this.queue.length > 0 && this.pages.length < this.options.maxPages) {
      const url = this.queue.shift()!;

      if (this.visited.has(url)) continue;
      this.visited.add(url);

      onProgress?.(`Crawling ${url} (${processed}/${this.options.maxPages})`);

      try {
        const page = await this.fetchPage(url);
        if (page) {
          this.pages.push(page);
          this.extractLinks(page.html).forEach((link) => {
            if (
              this.isInternalUrl(link) &&
              !this.visited.has(link) &&
              this.queue.length < this.options.maxPages
            ) {
              this.queue.push(link);
            }
          });
        }
      } catch (error) {
        console.error(`Failed to crawl ${url}:`, error);
        this.pages.push({
          url,
          statusCode: error instanceof AxiosError ? error.response?.status || 0 : 0,
          html: '',
          headers: {},
          crawledAt: new Date(),
        });
      }

      processed++;
    }

    return this.pages;
  }

  /**
   * Fetch single page
   */
  private async fetchPage(url: string): Promise<CrawledPage | null> {
    try {
      const response = await axios.get(url, {
        timeout: this.options.timeout,
        headers: {
          'User-Agent': this.options.userAgent,
        },
        maxRedirects: 5,
      });

      return {
        url: response.request.res.responseUrl || url,
        statusCode: response.status,
        html: response.data,
        headers: Object.keys(response.headers).reduce((acc: Record<string, string>, key) => {
          const value = response.headers[key];
          acc[key] = typeof value === 'string' ? value : String(value || '');
          return acc;
        }, {}),
        crawledAt: new Date(),
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        return {
          url,
          statusCode: error.response?.status || 0,
          html: '',
          headers: {},
          crawledAt: new Date(),
        };
      }
      throw error;
    }
  }

  /**
   * Extract links from HTML
   */
  private extractLinks(html: string): string[] {
    const $ = cheerio.load(html);
    const links: string[] = [];

    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (!href) return;

      try {
        const url = new URL(href, this.baseUrl).href;
        links.push(url);
      } catch {
        // Invalid URL, skip
      }
    });

    return [...new Set(links)]; // Remove duplicates
  }

  /**
   * Get crawled pages
   */
  getPages(): CrawledPage[] {
    return this.pages;
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      totalPages: this.pages.length,
      totalLinks: this.pages.reduce(
        (sum, page) => sum + this.extractLinks(page.html).length,
        0,
      ),
      failedPages: this.pages.filter((p) => p.statusCode >= 400).length,
    };
  }
}
