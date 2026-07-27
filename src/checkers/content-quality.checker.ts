/**
 * Content Quality Checker
 * Checks: thin content, keyword density, vocabulary diversity, repetitive language
 */

import * as cheerio from 'cheerio';
import { AuditIssue, Checker, CrawledPage, SiteContext } from '../types';

export class ContentQualityChecker implements Checker {
  ruleId = 'content-quality';

  private readonly minWordCount = 300;
  private readonly maxPrimaryKeywordDensity = 0.08;
  private readonly minVocabularyDiversity = 0.35;

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];

    if (!this.isHtmlPage(page)) {
      return issues;
    }

    const text = this.extractVisibleText(page.html);
    const words = this.tokenize(text);

    if (words.length === 0) {
      return issues;
    }

    issues.push(...this.checkThinContent(page, words));
    issues.push(...this.checkKeywordDensity(page, words));
    issues.push(...this.checkVocabularyDiversity(page, words));
    issues.push(...this.checkDuplicatePhrases(page, words, siteContext));

    return issues;
  }

  private checkThinContent(page: CrawledPage, words: string[]): AuditIssue[] {
    if (words.length >= this.minWordCount) {
      return [];
    }

    return [
      {
        ruleId: `${this.ruleId}:thin-content`,
        severity: 'warning',
        url: page.url,
        message: `Content is too thin (${words.length} words). Recommended: ${this.minWordCount}+ words.`,
        data: {
          wordCount: words.length,
          recommendedMinWordCount: this.minWordCount,
        },
      },
    ];
  }

  private checkKeywordDensity(page: CrawledPage, words: string[]): AuditIssue[] {
    const meaningfulWords = words.filter((word) => !this.isStopWord(word));
    if (meaningfulWords.length === 0) {
      return [];
    }

    const frequency = new Map<string, number>();
    for (const word of meaningfulWords) {
      frequency.set(word, (frequency.get(word) || 0) + 1);
    }

    const [primaryKeyword, count] = Array.from(frequency.entries()).sort((a, b) => b[1] - a[1])[0];
    const density = count / meaningfulWords.length;

    if (density <= this.maxPrimaryKeywordDensity || count < 4) {
      return [];
    }

    return [
      {
        ruleId: `${this.ruleId}:keyword-stuffing`,
        severity: 'warning',
        url: page.url,
        message: `Primary keyword appears too often (${Math.round(density * 100)}% density)`,
        data: {
          keyword: primaryKeyword,
          count,
          density: Number(density.toFixed(3)),
          maxRecommendedDensity: this.maxPrimaryKeywordDensity,
        },
      },
    ];
  }

  private checkVocabularyDiversity(page: CrawledPage, words: string[]): AuditIssue[] {
    const uniqueWords = new Set(words);
    const diversity = uniqueWords.size / words.length;

    if (diversity >= this.minVocabularyDiversity) {
      return [];
    }

    return [
      {
        ruleId: `${this.ruleId}:low-vocabulary-diversity`,
        severity: 'info',
        url: page.url,
        message: `Vocabulary diversity is low (${Math.round(diversity * 100)}%). Consider using more varied language.`,
        data: {
          diversity: Number(diversity.toFixed(3)),
          uniqueWords: uniqueWords.size,
          totalWords: words.length,
          recommendedMinDiversity: this.minVocabularyDiversity,
        },
      },
    ];
  }

  private checkDuplicatePhrases(page: CrawledPage, words: string[], siteContext: SiteContext): AuditIssue[] {
    const phrases = this.extractPhrases(words, 3);
    if (phrases.length === 0) {
      return [];
    }

    const frequency = new Map<string, number>();
    for (const phrase of phrases) {
      frequency.set(phrase, (frequency.get(phrase) || 0) + 1);
    }

    const repeated = Array.from(frequency.entries())
      .filter(([, count]) => count >= 4)
      .sort((a, b) => b[1] - a[1]);

    if (repeated.length === 0) {
      return [];
    }

    const [phrase, count] = repeated[0];
    return [
      {
        ruleId: `${this.ruleId}:repetitive-phrase`,
        severity: 'info',
        url: page.url,
        message: `Repeated phrase detected: "${phrase}" appears ${count} times`,
        data: {
          phrase,
          count,
          relatedPages: this.findSimilarPages(page, siteContext, phrase).slice(0, 10),
        },
      },
    ];
  }

  private findSimilarPages(page: CrawledPage, siteContext: SiteContext, phrase: string): string[] {
    return siteContext.pages
      .filter((candidate) => candidate.url !== page.url && candidate.html.includes(phrase))
      .map((candidate) => candidate.url);
  }

  private extractVisibleText(html: string): string {
    const $ = cheerio.load(html);
    $('script, style, noscript').remove();
    return $('body').text().replace(/\s+/g, ' ').trim();
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s\u00C0-\u024F]/g, ' ')
      .split(/\s+/)
      .map((word) => word.trim())
      .filter((word) => word.length > 1);
  }

  private extractPhrases(words: string[], size: number): string[] {
    if (words.length < size) {
      return [];
    }

    const phrases: string[] = [];
    for (let i = 0; i <= words.length - size; i++) {
      phrases.push(words.slice(i, i + size).join(' '));
    }

    return phrases;
  }

  private isStopWord(word: string): boolean {
    return this.stopWords.has(word);
  }

  private isHtmlPage(page: CrawledPage): boolean {
    const contentType = page.headers['content-type'] || '';
    return (
      contentType.includes('text/html') ||
      contentType.includes('application/xhtml+xml') ||
      contentType === ''
    );
  }

  private readonly stopWords = new Set([
    'a',
    'an',
    'and',
    'are',
    'as',
    'at',
    'be',
    'by',
    'for',
    'from',
    'has',
    'have',
    'he',
    'her',
    'his',
    'i',
    'in',
    'is',
    'it',
    'its',
    'of',
    'on',
    'or',
    'our',
    'she',
    'that',
    'the',
    'their',
    'them',
    'there',
    'this',
    'to',
    'was',
    'we',
    'were',
    'with',
    'you',
    'your',
  ]);
}
