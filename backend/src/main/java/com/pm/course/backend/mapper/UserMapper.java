package com.pm.course.backend.mapper;

import com.pm.course.backend.dto.response.UserResponse;
import com.pm.course.backend.model.entity.User;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingConstants;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(
		componentModel = MappingConstants.ComponentModel.SPRING,
		nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface UserMapper {

	@Mapping(target = "isActive", source = "active")
	UserResponse toResponse(User user);

}
