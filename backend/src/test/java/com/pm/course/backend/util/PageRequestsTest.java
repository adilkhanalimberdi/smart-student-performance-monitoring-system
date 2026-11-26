package com.pm.course.backend.util;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import static org.assertj.core.api.Assertions.assertThat;

class PageRequestsTest {

	@Test
	void pageSizeStaysBetweenOneAndAHundred() {
		assertThat(PageRequests.of(0, 0, Sort.unsorted(), "id").getPageSize()).isEqualTo(PageRequests.DEFAULT_SIZE);
		assertThat(PageRequests.of(0, 5000, Sort.unsorted(), "id").getPageSize()).isEqualTo(100);
		assertThat(PageRequests.of(-3, 10, Sort.unsorted(), "id").getPageNumber()).isZero();
	}

	@Test
	void theIdBreaksTiesSoPagesNeverOverlap() {
		Pageable pageable = PageRequests.of(1, 20, Sort.by(Sort.Direction.DESC, "currentRiskScore"), "userId");

		assertThat(pageable.getSort().toList()).extracting(Sort.Order::getProperty).containsExactly("currentRiskScore", "userId");
	}

	@Test
	void searchTextIsMatchedLiterally() {
		assertThat(PageRequests.likePattern("  ")).isNull();
		assertThat(PageRequests.likePattern("AiGeRiM")).isEqualTo("%aigerim%");
		assertThat(PageRequests.likePattern("100%_x")).isEqualTo("%100\\%\\_x%");
	}

}
